import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { redactSensitiveText } from './security.js';

dotenv.config();

let handlersAttached = false;
let isConnecting = false;

/**
 * Safely masks database credentials from connection strings before logging
 * Prevents password leakage in logs or monitoring systems
 */
export const sanitizeMongoUri = (uri) => {
  if (!uri || typeof uri !== 'string') return '';
  try {
    const parsed = new URL(uri);
    if (parsed.password) {
      parsed.password = '****';
    }
    return parsed.toString();
  } catch {
    // Fallback regex for non-standard URI schemes or complex query parameters
    return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
  }
};

/**
 * Common Mongoose connection options optimized for high-throughput and connection safety
 */
const getMongoOptions = () => ({
  serverSelectionTimeoutMS: parseInt(process.env.DB_SERVER_SELECTION_TIMEOUT_MS || '15000', 10),
  connectTimeoutMS: parseInt(process.env.DB_CONNECT_TIMEOUT_MS || '15000', 10),
  socketTimeoutMS: parseInt(process.env.DB_SOCKET_TIMEOUT_MS || '45000', 10),
  maxPoolSize: parseInt(process.env.DB_MAX_POOL_SIZE || '25', 10),
  minPoolSize: parseInt(process.env.DB_MIN_POOL_SIZE || '2', 10),
  retryWrites: true,
  w: 'majority',
  autoIndex: process.env.NODE_ENV !== 'production' // Best practice: disable auto-indexing in production
});

/**
 * Attach lifecycle event listeners once to prevent EventEmitter memory leaks
 */
function setupConnectionHandlers() {
  if (handlersAttached) return;
  handlersAttached = true;

  mongoose.connection.on('connected', () => {
    console.log(`🔗 [Database] MongoDB connection established.`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  [Database] MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('🔄 [Database] MongoDB reconnected successfully.');
  });

  mongoose.connection.on('error', (err) => {
    console.error('❌ [Database] MongoDB connection error:', redactSensitiveText(err.message));
  });
}

/**
 * Main Database Connection Function
 * Supports MongoDB Atlas with transient retry logic, and conditional local development fallback
 */
export const connectDB = async (retries = 2, delayMs = 2000) => {
  // 1. Return immediately if already connected
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  // 2. Prevent overlapping simultaneous connection attempts
  if (isConnecting) {
    console.log('[Database] Connection attempt already in progress, waiting...');
    let waited = 0;
    while (mongoose.connection.readyState === 2 && waited < 15000) {
      await new Promise((r) => setTimeout(r, 250));
      waited += 250;
    }
    return mongoose.connection.readyState === 1;
  }

  isConnecting = true;
  setupConnectionHandlers();

  const isProduction = process.env.NODE_ENV === 'production';
  const customUri = (process.env.MONGODB_URI || '').trim();
  const options = getMongoOptions();

  try {
    // 3. Primary: If MONGODB_URI is provided
    if (customUri && !customUri.includes('127.0.0.1:27017')) {
      const sanitized = sanitizeMongoUri(customUri);
      console.log(`[Database] Connecting to primary MongoDB at: ${sanitized}...`);

      for (let attempt = 1; attempt <= retries + 1; attempt++) {
        try {
          await mongoose.connect(customUri, options);
          console.log(`✅ [Database] Successfully connected to MongoDB (${mongoose.connection.name} @ ${mongoose.connection.host || 'cluster'})`);
          return true;
        } catch (err) {
          const safeMsg = redactSensitiveText(err.message);
          const isLastAttempt = attempt === retries + 1;
          console.warn(`⚠️  [Database] Connection attempt ${attempt}/${retries + 1} failed: ${safeMsg}`);

          if (!isLastAttempt) {
            console.log(`⏳ [Database] Retrying connection in ${delayMs / 1000}s...`);
            await new Promise((r) => setTimeout(r, delayMs));
            continue;
          }

          // In production, do NOT fall back to local MongoDB to prevent split-brain & data loss
          if (isProduction) {
            throw new Error(`Production database connection failed: ${safeMsg}`);
          }

          // Diagnostic guidance for development
          if (
            err.message.includes('Could not connect to any servers') ||
            err.message.includes('whitelist') ||
            err.message.includes('ETIMEDOUT') ||
            err.name === 'MongooseServerSelectionError'
          ) {
            console.warn(`\n💡 [Database] MongoDB Atlas Network Troubleshooting:`);
            console.warn(`   1. Open https://cloud.mongodb.com -> "Network Access"`);
            console.warn(`   2. Ensure your current IP is whitelisted (or 0.0.0.0/0 for dev environments).`);
            console.warn(`   3. Check database user credentials and cluster status.`);
            console.warn(`   Falling back to local MongoDB daemon for development...\n`);
          }
        }
      }
    }

    // 4. Local fallback (Only for non-production environments)
    if (isProduction) {
      throw new Error('MONGODB_URI must be configured with a valid remote MongoDB cluster in production.');
    }

    const localUri = process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/studynation';
    console.log(`[Database] Connecting to local MongoDB at ${localUri}...`);

    await mongoose.connect(localUri, {
      ...options,
      serverSelectionTimeoutMS: 3000,
      connectTimeoutMS: 3000
    });

    console.log(`✅ [Database] Connected to local MongoDB (${mongoose.connection.name})`);
    return true;
  } catch (err) {
    console.error('❌ [Database] Fatal connection error:', redactSensitiveText(err.message));
    throw err;
  } finally {
    isConnecting = false;
  }
};

/**
 * Returns true if Mongoose has an active, ready connection
 */
export const isMongoConnected = () => {
  return mongoose.connection.readyState === 1;
};

/**
 * Gracefully disconnects from MongoDB
 */
export const closeDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
      console.log('🛑 [Database] MongoDB connection closed.');
    } catch (err) {
      console.error('⚠️ [Database] Error closing MongoDB connection:', err.message);
    }
  }
};

export default { connectDB, isMongoConnected, closeDB, sanitizeMongoUri };
