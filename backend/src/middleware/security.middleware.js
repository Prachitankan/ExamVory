import crypto from 'crypto';

/**
 * Security & HTTP Request Hardening Middleware
 * Implements security guidelines issued post-eMudhra PKI incident / CERT-In advisories:
 * 1. Strict HTTP Method & Header verification (blocks method-override and spoofing)
 * 2. High-Grade Transport Security (HSTS with preload, nosniff, anti-clickjacking)
 * 3. Request Correlation ID generation for non-repudiation audit trails
 * 4. Anti-Replay timestamp validation
 * 5. In-memory Rate Limiting for authentication endpoints
 */

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']);

// Rate limiting map for auth endpoints
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_AUTH_ATTEMPTS = 15; // 15 attempts per minute per IP

/**
 * 1. Strict HTTP Request Method and Security Headers
 */
export const enforceSecureHeadersAndMethods = (req, res, next) => {
  // Method verification
  if (!ALLOWED_METHODS.has(req.method)) {
    return res.status(405).json({
      error: `Method ${req.method} not allowed. Compliant with safe HTTP guidelines.`
    });
  }

  // Block method-override tampering (prevents verb tunneling)
  if (req.headers['x-http-method-override'] || req.headers['x-method-override']) {
    return res.status(400).json({
      error: 'HTTP Method override headers are prohibited under current security policy.'
    });
  }

  // 128-bit Cryptographic Request ID for audit logging (Non-repudiation)
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  // Defense-in-depth Security Headers (HSTS, Anti-sniffing, Anti-clickjacking)
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  next();
};

/**
 * 2. In-Memory Adaptive Rate Limiter for Authentication & OTP Endpoints
 */
export const authRateLimiter = (req, res, next) => {
  // Only apply to auth mutations (register, login, verify-otp, resend-otp)
  const isAuthMutation = req.path.startsWith('/auth') && req.method === 'POST';
  if (!isAuthMutation) {
    return next();
  }

  const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
  const now = Date.now();

  const record = rateLimitMap.get(clientIp) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };

  if (now > record.resetAt) {
    record.count = 1;
    record.resetAt = now + RATE_LIMIT_WINDOW_MS;
  } else {
    record.count += 1;
  }

  rateLimitMap.set(clientIp, record);

  // Clean old entries periodically
  if (rateLimitMap.size > 5000) {
    for (const [key, val] of rateLimitMap.entries()) {
      if (now > val.resetAt) rateLimitMap.delete(key);
    }
  }

  if (record.count > MAX_AUTH_ATTEMPTS) {
    const retryAfter = Math.ceil((record.resetAt - now) / 1000);
    res.setHeader('Retry-After', retryAfter);
    return res.status(429).json({
      error: `Too many authentication attempts. In accordance with security guidelines, please wait ${retryAfter} seconds before trying again.`,
      retryAfterSeconds: retryAfter
    });
  }

  next();
};

/**
 * 3. Anti-Replay Timestamp Validator
 * If the client provides an X-Request-Timestamp header, verify it is within a valid freshness window (5 min)
 */
export const antiReplayValidator = (req, res, next) => {
  const clientTimestamp = req.headers['x-request-timestamp'];
  if (clientTimestamp) {
    const timeNum = parseInt(clientTimestamp, 10);
    const now = Date.now();
    const allowedDrift = 5 * 60 * 1000; // 5 minutes

    if (isNaN(timeNum) || Math.abs(now - timeNum) > allowedDrift) {
      return res.status(400).json({
        error: 'Request timestamp expired or outside permitted drift window. Replay protection active.'
      });
    }
  }
  next();
};

/**
 * 4. Audit Logger for Authentication Events
 */
export const logSecurityAudit = (event, { userId, email, mobile, ip, status, details = '' }) => {
  const timestamp = new Date().toISOString();
  console.log(`[SECURITY AUDIT] ${timestamp} | EVENT: ${event} | USER: ${email || mobile || userId || 'Anonymous'} | IP: ${ip} | STATUS: ${status} ${details ? '| ' + details : ''}`);
};
