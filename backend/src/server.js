import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import routes from './routes/index.js';
import { connectDB, closeDB } from './config/db.js';
import { db } from './models/db.js';
import { getAllowedOrigins, isProduction, redactSensitiveText, sendServerError } from './config/security.js';
import {
  enforceSecureHeadersAndMethods,
  authRateLimiter,
  antiReplayValidator
} from './middleware/security.middleware.js';

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const DEFAULT_PORT = parseInt(process.env.PORT || '5000', 10);

// 1. Post-eMudhra HTTP Request & Security Hardening
app.use(enforceSecureHeadersAndMethods);
app.use(antiReplayValidator);

// 2. CORS Policy (Origin-Restricted in Production)
const allowedOrigins = getAllowedOrigins();
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    if (allowedOrigins.has(normalized) || (!isProduction() && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized))) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-Id',
    'X-Request-Timestamp'
  ],
  exposedHeaders: ['X-Request-Id', 'Content-Disposition']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 3. Rate Limiting for Authentication / OTP Endpoints
app.use('/api', authRateLimiter);

// 4. Non-repudiation Request Logger with Request Correlation ID
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const reqId = req.id || 'N/A';
    console.log(`[${new Date().toISOString().split('T')[1].slice(0, 8)}] [${reqId.slice(0, 8)}] ${req.method} ${redactSensitiveText(req.originalUrl)} ${res.statusCode} - ${duration}ms`);
  });
  next();
});

// 5. API Routes
app.use('/api', routes);

// 6. Security Compliance Metadata Endpoint
app.get('/api/security/compliance', (req, res) => {
  res.json({
    framework: 'CERT-In / CCA PKI & Transport Security Standard',
    postEMudhraMeasures: {
      highEntropyCSPRNG: 'Enforced via Node crypto.randomInt and OpenSSL CSPRNG (Replaced pseudo-random generators)',
      algorithmPinning: 'Explicit HS256 enforcement (Preventing algorithm confusion & key tampering)',
      transportSecurity: 'HSTS max-age=63072000; includeSubDomains; preload',
      antiReplayProtection: 'Timestamp drift validation window (300s) + X-Request-Id correlation',
      rateLimiting: 'Brute-force throttle active on authentication mutations',
      defenseInDepth: {
        xContentTypeOptions: 'nosniff',
        xFrameOptions: 'DENY',
        referrerPolicy: 'strict-origin-when-cross-origin',
        permissionsPolicy: 'Restricted camera, mic, geolocation'
      }
    },
    timestamp: new Date().toISOString()
  });
});

// Root route
app.get('/', (req, res) => {
  res.json({
    name: 'Examvory API',
    status: 'operational',
    description: 'REST API for All Government Exam CBT Mock Tests & Analytics'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({
      error: 'Origin blocked by CORS policy',
      referenceId: req.id
    });
  }
  return sendServerError(res, 'Internal server error', err, err?.status || 500);
});

let currentServer = null;
let retryCount = 0;
const MAX_RETRIES = 3;

function startServer(port) {
  currentServer = app.listen(port, '0.0.0.0', () => {
    console.log(`===============================================`);
    if (isProduction()) {
      console.log(`🚀 Examvory Backend running in PRODUCTION mode on port ${port}`);
      console.log(`📡 Health endpoint: /api/health`);
    } else {
      console.log(`🚀 Examvory Backend running on http://localhost:${port}`);
      console.log(`📡 Health Check: http://localhost:${port}/api/health`);
      console.log(`🛡️  Security Compliance: http://localhost:${port}/api/security/compliance`);
      console.log(`🎯 Mock Tests Catalog: http://localhost:${port}/api/mocks`);
    }
    console.log(`===============================================`);
  });

  currentServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      if (retryCount < MAX_RETRIES) {
        retryCount++;
        console.log(`\n⏳ Port ${port} is releasing (attempt ${retryCount}/${MAX_RETRIES}), retrying in 1s...`);
        setTimeout(() => {
          startServer(port);
        }, 1000);
      } else if (!isProduction()) {
        const nextPort = port + 1;
        console.log(`\n⚠️  Port ${port} is in use. Auto-switching to port ${nextPort}...`);
        retryCount = 0;
        startServer(nextPort);
      } else {
        console.error(`FATAL: Port ${port} is unavailable in production; exiting.`);
        process.exit(1);
      }
    } else {
      console.error('Server startup error:', redactSensitiveText(err?.message || 'Unknown server error'));
      if (isProduction()) process.exit(1);
    }
  });
}

async function cleanupAndExit() {
  try {
    if (currentServer) {
      await new Promise((resolve) => currentServer.close(resolve));
    }
    await closeDB();
  } catch (err) {
    console.error('Error during shutdown:', redactSensitiveText(err?.message || ''));
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', cleanupAndExit);
process.on('SIGTERM', cleanupAndExit);
process.on('SIGUSR2', cleanupAndExit);

// Graceful error protection to prevent server termination
process.on('unhandledRejection', (reason) => {
  console.error('⚠️ [Server] Unhandled Promise Rejection intercepted:', redactSensitiveText(reason?.message || String(reason || '')));
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ [Server] Uncaught Exception intercepted:', redactSensitiveText(err?.message || ''));
});

// Initialize database and start server
async function init() {
  try {
    await connectDB();
    await db.seedInitialData();
  } catch (err) {
    const safeMsg = redactSensitiveText(err?.message || '');
    if (isProduction()) {
      console.error('❌ [Server] Production startup aborted due to database connection failure:', safeMsg);
      process.exit(1);
    }
    console.warn('Initial DB setup notice:', safeMsg);
  }
  startServer(DEFAULT_PORT);
}

init();

export default app;
