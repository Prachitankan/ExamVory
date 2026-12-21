import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { isProduction, redactSensitiveText } from './security.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ENV_PATH = path.resolve(__dirname, '../../.env');

// Load from CWD first, then fallback to backend/.env without overriding explicit host env vars
dotenv.config({ override: false });
dotenv.config({ path: BACKEND_ENV_PATH, override: false });

let handlersAttached = false;
let connectionPromise = null;
let indexesEnsured = false;
let isShuttingDown = false;

/**
 * Safely parses positive integer env values and guards against NaN or invalid <= 0 bounds
 */
function parsePositiveInt(rawVal, fallback, minVal = 1) {
  if (rawVal === undefined || rawVal === null) return fallback;
  const trimmed = String(rawVal).trim();
  if (!trimmed) return fallback;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < minVal) return fallback;
  return parsed;
}

/**
 * Safely masks database credentials, cluster hosts, DB names, and query secrets from URIs before logging
 */
export const sanitizeMongoUri = (uri) => {
  if (!uri || typeof uri !== 'string') return '';
  const trimmed = uri.trim();
  const schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/);
  if (!schemeMatch) return '[REDACTED_URI]';

  const [, scheme, rest] = schemeMatch;
  if (isProduction()) {
    return `${scheme}[REDACTED]@[REDACTED_HOST]`;
  }

  const beforeQuery = rest.split(/[?#]/)[0];
  const lastAt = beforeQuery.lastIndexOf('@');
  const hostSection = lastAt !== -1 ? beforeQuery.slice(lastAt + 1) : beforeQuery;
  const primaryHost = hostSection.split('/')[0].split(',')[0] || '[REDACTED_HOST]';
  return `${scheme}[REDACTED]@${primaryHost}`;
};

/**
 * Common Mongoose connection options hardened against NaN config values and real-time socket stalls
 */
const getMongoOptions = () => {
  const maxPoolSize = parsePositiveInt(process.env.DB_MAX_POOL_SIZE, 25, 1);
  const minPoolSize = Math.min(parsePositiveInt(process.env.DB_MIN_POOL_SIZE, 2, 0), maxPoolSize);

  return {
    serverSelectionTimeoutMS: parsePositiveInt(process.env.DB_SERVER_SELECTION_TIMEOUT_MS, 15000, 1000),
    connectTimeoutMS: parsePositiveInt(process.env.DB_CONNECT_TIMEOUT_MS, 15000, 1000),
    socketTimeoutMS: parsePositiveInt(process.env.DB_SOCKET_TIMEOUT_MS, 45000, 5000),
    maxIdleTimeMS: parsePositiveInt(process.env.DB_MAX_IDLE_TIME_MS, 60000, 5000),
    heartbeatFrequencyMS: 10000,
    maxPoolSize,
    minPoolSize,
    retryWrites: true,
    w: 'majority',
    autoIndex: !isProduction()
  };
};

/**
 * Attach lifecycle event listeners once to prevent EventEmitter listener leaks
 */
function setupConnectionHandlers() {
  if (handlersAttached) return;
  handlersAttached = true;

  mongoose.connection.on('connected', () => {
    console.log('🔗 [Database] MongoDB connection established.');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  [Database] MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('🔄 [Database] MongoDB reconnected successfully.');
  });

  mongoose.connection.on('close', () => {
    console.log('🔒 [Database] MongoDB connection handle closed.');
  });

  mongoose.connection.on('error', (err) => {
    console.error('❌ [Database] MongoDB connection error:', redactSensitiveText(err?.message || 'Connection error'));
  });
}

/**
 * Ensures additive unique, compound, text, and TTL indexes exist once on boot
 * (Critical in production where autoIndex is false)
 */
async function ensureDatabaseIndexes() {
  if (indexesEnsured || process.env.DB_ENSURE_INDEXES === 'false') return;
  const models = Object.values(mongoose.models);
  if (models.length === 0) return;

  try {
    // Safely upgrade legacy non-sparse unique mobile_1 index so admin/no-mobile accounts don't collide
    const User = mongoose.models.User;
    if (User?.collection) {
      try {
        const existingUserIndexes = await User.collection.indexes();
        const mobileIdx = existingUserIndexes.find((idx) => idx.name === 'mobile_1');
        if (mobileIdx && !mobileIdx.sparse) {
          await User.collection.dropIndex('mobile_1');
        }
      } catch (idxErr) {
        if (idxErr?.code !== 26 && idxErr?.codeName !== 'NamespaceNotFound') {
          console.warn('⚠️  [Database] Legacy mobile index check notice:', redactSensitiveText(idxErr?.message || ''));
        }
      }
    }

    const results = await Promise.allSettled(models.map((m) => m.createIndexes()));
    const failures = results.filter((r) => r.status === 'rejected');
    if (failures.length > 0) {
      if (isProduction()) {
        console.warn(`⚠️  [Database] ${failures.length} index verification warning(s) encountered.`);
      } else {
        failures.forEach((f) =>
          console.warn('⚠️  [Database] Index ensure notice:', redactSensitiveText(f.reason?.message || ''))
        );
      }
    }
    indexesEnsured = true;
  } catch (err) {
    console.warn('⚠️  [Database] Index ensure skipped:', redactSensitiveText(err?.message || ''));
  }
}

async function sleepWithShutdownCheck(ms) {
  const step = 200;
  let elapsed = 0;
  while (elapsed < ms) {
    if (isShuttingDown) return false;
    await new Promise((r) => setTimeout(r, Math.min(step, ms - elapsed)));
    elapsed += step;
  }
  return !isShuttingDown;
}

/**
 * Main Database Connection Function
 * Uses shared in-flight promise locking (race-safe), exponential backoff, redacted logging,
 * and strict production isolation (no silent local fallback in production).
 */
export const connectDB = async (retries = 2, delayMs = 2000) => {
  if (isShuttingDown) {
    throw new Error('Cannot connect to MongoDB while server shutdown is in progress.');
  }

  if (mongoose.connection.readyState === 1) {
    await ensureDatabaseIndexes();
    return true;
  }

  // Coalesce concurrent callers onto the exact same in-flight promise (even across retry backoffs)
  if (connectionPromise) {
    return connectionPromise;
  }

  const safeRetries = Number.isInteger(retries) && retries >= 0 ? retries : 2;
  const baseDelay = parsePositiveInt(delayMs, 2000, 100);

  connectionPromise = (async () => {
    setupConnectionHandlers();

    const prod = isProduction();
    const customUri = (process.env.MONGODB_URI || '').trim();
    const options = getMongoOptions();

    try {
      // 1. Primary configured MONGODB_URI (supports remote Atlas OR explicit local/container URI)
      if (customUri) {
        const sanitized = sanitizeMongoUri(customUri);
        console.log(`[Database] Connecting to primary MongoDB (${sanitized})...`);

        for (let attempt = 1; attempt <= safeRetries + 1; attempt++) {
          if (isShuttingDown) {
            throw new Error('MongoDB connection aborted due to shutdown.');
          }

          try {
            await mongoose.connect(customUri, options);
            await ensureDatabaseIndexes();
            console.log('✅ [Database] Primary MongoDB connection ready.');
            return true;
          } catch (err) {
            const safeMsg = redactSensitiveText(err?.message || 'Unknown connection error');
            const isLastAttempt = attempt === safeRetries + 1;
            console.warn(`⚠️  [Database] Connection attempt ${attempt}/${safeRetries + 1} failed: ${safeMsg}`);

            if (!isLastAttempt) {
              const backoffMs = Math.round(baseDelay * Math.pow(2, attempt - 1) + Math.random() * 250);
              console.log(`⏳ [Database] Retrying connection in ${(backoffMs / 1000).toFixed(1)}s...`);
              const shouldContinue = await sleepWithShutdownCheck(backoffMs);
              if (!shouldContinue) {
                throw new Error('MongoDB retry aborted due to shutdown.');
              }
              continue;
            }

            // Never fall back silently to a local DB in production (prevents split-brain & data loss)
            if (prod) {
              throw new Error(`Production database connection failed: ${safeMsg}`);
            }

            if (
              err?.message?.includes('Could not connect to any servers') ||
              err?.message?.includes('whitelist') ||
              err?.message?.includes('ETIMEDOUT') ||
              err?.name === 'MongooseServerSelectionError'
            ) {
              console.warn('\n💡 [Database] Remote MongoDB unreachable (check Atlas Network Access whitelist/credentials).');
              console.warn('   Falling back to local MongoDB for non-production development...\n');
            }
          }
        }
      }

      // 2. Local fallback (strictly forbidden in production)
      if (prod) {
        throw new Error('MONGODB_URI must be configured in production.');
      }

      const localUri = (process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/examvory').trim();
      console.log(`[Database] Connecting to local development MongoDB (${sanitizeMongoUri(localUri)})...`);

      await mongoose.connect(localUri, {
        ...options,
        serverSelectionTimeoutMS: 3000,
        connectTimeoutMS: 3000
      });
      await ensureDatabaseIndexes();

      console.log('✅ [Database] Connected to local development MongoDB.');
      return true;
    } catch (err) {
      console.error('❌ [Database] Fatal connection error:', redactSensitiveText(err?.message || 'Connection failed'));
      throw err;
    }
  })();

  try {
    return await connectionPromise;
  } finally {
    connectionPromise = null;
  }
};

/**
 * Returns true if Mongoose has an active, ready connection
 */
export const isMongoConnected = () => {
  return mongoose.connection.readyState === 1;
};

/**
 * Gracefully disconnects from MongoDB and aborts any in-flight retry loops
 */
export const closeDB = async () => {
  isShuttingDown = true;
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
      console.log('🛑 [Database] MongoDB connection closed.');
    } catch (err) {
      console.error('⚠️  [Database] Error closing MongoDB connection:', redactSensitiveText(err?.message || ''));
    }
  }
  indexesEnsured = false;
  isShuttingDown = false;
};

export default { connectDB, isMongoConnected, closeDB, sanitizeMongoUri };
