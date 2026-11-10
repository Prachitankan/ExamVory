import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import routes from './routes/index.js';
import { connectDB } from './config/db.js';
import { db } from './models/db.js';
import {
  enforceSecureHeadersAndMethods,
  authRateLimiter,
  antiReplayValidator
} from './middleware/security.middleware.js';

dotenv.config();

const app = express();
const DEFAULT_PORT = parseInt(process.env.PORT || '5000', 10);

// 1. Post-eMudhra HTTP Request & Security Hardening
app.use(enforceSecureHeadersAndMethods);
app.use(antiReplayValidator);

// 2. CORS Policy (Explicit Allowed Headers & Methods)
app.use(cors({
  origin: '*',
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
    console.log(`[${new Date().toISOString().split('T')[1].slice(0, 8)}] [${reqId.slice(0, 8)}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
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
    name: 'FreeMockMaster API',
    description: 'REST API for DSSSB, SSC & Railway mock exams, rank calculator & test simulation engine',
    securityStandards: 'CERT-In / CCA post-eMudhra compliance active',
    endpoints: {
      health: '/api/health',
      securityCompliance: '/api/security/compliance',
      mocks: '/api/mocks',
      userDashboard: '/api/user/dashboard',
      adminOverview: '/api/admin/overview',
      calculator: '/api/calculator/rank',
      reviews: '/api/reviews'
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Cannot ${req.method} ${req.url}` });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

let currentServer = null;
let retryCount = 0;
const MAX_RETRIES = 3;

function startServer(port) {
  currentServer = app.listen(port, () => {
    console.log(`===============================================`);
    console.log(`🚀 FreeMockMaster Backend running on http://localhost:${port}`);
    console.log(`📡 Health Check: http://localhost:${port}/api/health`);
    console.log(`🛡️  Security Compliance: http://localhost:${port}/api/security/compliance`);
    console.log(`🎯 Mock Tests Catalog: http://localhost:${port}/api/mocks`);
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
      } else {
        const nextPort = port + 1;
        console.log(`\n⚠️  Port ${port} is in use. Auto-switching to port ${nextPort}...`);
        retryCount = 0;
        startServer(nextPort);
      }
    } else {
      console.error('Server startup error:', err);
    }
  });
}

function cleanupAndExit() {
  if (currentServer) {
    currentServer.close(() => {
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', cleanupAndExit);
process.on('SIGTERM', cleanupAndExit);
process.on('SIGUSR2', cleanupAndExit);

// Graceful error protection to prevent server termination
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ [Server] Unhandled Promise Rejection intercepted:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ [Server] Uncaught Exception intercepted:', err.message, err.stack);
});

// Initialize database and start server
async function init() {
  try {
    await connectDB();
    await db.seedInitialData();
  } catch (err) {
    console.warn('Initial DB setup notice:', err.message);
  }
  startServer(DEFAULT_PORT);
}

init();

export default app;
