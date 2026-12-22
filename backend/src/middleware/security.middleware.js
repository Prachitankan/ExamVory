import crypto from 'crypto';
import { maskEmail, maskMobile, redactSensitiveText } from '../config/security.js';

/**
 * Security & HTTP Request Hardening Middleware
 * 1. Strict HTTP Method & Header verification (blocks method-override and spoofing)
 * 2. High-Grade Transport Security (HSTS with preload, nosniff, anti-clickjacking)
 * 3. Request Correlation ID generation for non-repudiation & error reference IDs
 * 4. Anti-Replay timestamp validation
 * 5. Dual Per-IP AND Per-Account Rate Limiting for signup, login, verification & OTP endpoints
 * 6. Redacted Security Audit Logger
 */

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']);

// Independent sliding/fixed windows for Per-IP and Per-Account throttling
const ipRateLimitMap = new Map();
const accountRateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_IP_AUTH_ATTEMPTS = 25;
const MAX_ACCOUNT_AUTH_ATTEMPTS = 6;

function normalizeAccountIdentifier(req) {
  const raw =
    req.body?.email ||
    req.body?.identifier ||
    req.body?.mobile ||
    req.query?.email ||
    '';
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().toLowerCase();
  const digits = trimmed.replace(/\D/g, '');
  if (!trimmed.includes('@') && digits.length >= 10) {
    return digits.slice(-10);
  }
  return trimmed;
}

function getAuthBucketGroup(path) {
  if (/register|signup/i.test(path)) return 'signup';
  if (/resend|verify|otp/i.test(path)) return 'otp_verify';
  return 'login';
}

function consumeRateSlot(store, key, maxLimit, now) {
  const record = store.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > record.resetAt) {
    record.count = 1;
    record.resetAt = now + RATE_LIMIT_WINDOW_MS;
  } else {
    record.count += 1;
  }
  store.set(key, record);

  if (store.size > 5000) {
    for (const [k, val] of store.entries()) {
      if (now > val.resetAt) store.delete(k);
    }
  }

  return {
    exceeded: record.count > maxLimit,
    retryAfter: Math.max(1, Math.ceil((record.resetAt - now) / 1000))
  };
}

/**
 * 1. Strict HTTP Request Method and Security Headers
 */
export const enforceSecureHeadersAndMethods = (req, res, next) => {
  if (!ALLOWED_METHODS.has(req.method)) {
    return res.status(405).json({
      error: 'HTTP method not allowed.'
    });
  }

  // Block method-override tampering (prevents verb tunneling)
  if (req.headers['x-http-method-override'] || req.headers['x-method-override']) {
    return res.status(400).json({
      error: 'HTTP Method override headers are prohibited under current security policy.'
    });
  }

  // Always server-generate a high-entropy 128-bit UUID Request/Reference ID
  const requestId = crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  // Defense-in-depth Security Headers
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
 * 2. Dual Per-IP & Per-Account Rate Limiter for Signup, Login, Verification & OTP Endpoints
 */
export const authRateLimiter = (req, res, next) => {
  const isProtectedAuthRoute =
    req.path.startsWith('/auth') &&
    ['POST', 'GET'].includes(req.method) &&
    req.path !== '/auth/me';

  if (!isProtectedAuthRoute) {
    return next();
  }

  const now = Date.now();
  const bucketGroup = getAuthBucketGroup(req.path);
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const ipKey = `ip:${bucketGroup}:${clientIp}`;

  const ipStatus = consumeRateSlot(ipRateLimitMap, ipKey, MAX_IP_AUTH_ATTEMPTS, now);
  if (ipStatus.exceeded) {
    res.setHeader('Retry-After', ipStatus.retryAfter);
    return res.status(429).json({
      error: `Too many requests from this IP. Please wait ${ipStatus.retryAfter} seconds before trying again.`,
      retryAfterSeconds: ipStatus.retryAfter,
      referenceId: req.id
    });
  }

  const accountId = normalizeAccountIdentifier(req);
  if (accountId) {
    const acctKey = `acct:${bucketGroup}:${accountId}`;
    const acctStatus = consumeRateSlot(accountRateLimitMap, acctKey, MAX_ACCOUNT_AUTH_ATTEMPTS, now);
    if (acctStatus.exceeded) {
      res.setHeader('Retry-After', acctStatus.retryAfter);
      return res.status(429).json({
        error: `Too many attempts for this account. Please wait ${acctStatus.retryAfter} seconds before trying again.`,
        retryAfterSeconds: acctStatus.retryAfter,
        referenceId: req.id
      });
    }
  }

  next();
};

const submissionRateLimitMap = new Map();
const MAX_IP_SUBMISSIONS = 12;

/**
 * 2b. Per-IP Rate Limiter for Public Missing Paper Submissions (URL / PDF uploads)
 */
export const submissionRateLimiter = (req, res, next) => {
  const now = Date.now();
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const ipKey = `ip:submission:${clientIp}`;
  const ipStatus = consumeRateSlot(submissionRateLimitMap, ipKey, MAX_IP_SUBMISSIONS, now);

  if (ipStatus.exceeded) {
    res.setHeader('Retry-After', ipStatus.retryAfter);
    return res.status(429).json({
      error: `Too many paper submissions from this IP. Please wait ${ipStatus.retryAfter} seconds before trying again.`,
      retryAfterSeconds: ipStatus.retryAfter,
      referenceId: req.id
    });
  }

  next();
};

/**
 * 3. Anti-Replay Timestamp Validator
 */
export const antiReplayValidator = (req, res, next) => {
  const clientTimestamp = req.headers['x-request-timestamp'];
  if (clientTimestamp) {
    const timeNum = parseInt(clientTimestamp, 10);
    const now = Date.now();
    const allowedDrift = 5 * 60 * 1000;

    if (isNaN(timeNum) || Math.abs(now - timeNum) > allowedDrift) {
      return res.status(400).json({
        error: 'Request timestamp expired or outside permitted drift window.'
      });
    }
  }
  next();
};

/**
 * 4. Redacted Audit Logger for Authentication & Security Events
 */
export const logSecurityAudit = (event, { userId, email, mobile, ip, status, details = '' } = {}) => {
  const timestamp = new Date().toISOString();
  const safeActor = email
    ? maskEmail(email)
    : mobile
      ? maskMobile(mobile)
      : (userId || 'Anonymous');
  const safeDetails = details ? `| ${redactSensitiveText(details)}` : '';
  console.log(`[SECURITY AUDIT] ${timestamp} | EVENT: ${event} | USER: ${safeActor} | IP: ${ip || 'unknown'} | STATUS: ${status} ${safeDetails}`);
};
