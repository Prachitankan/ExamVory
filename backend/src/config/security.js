import crypto from 'crypto';

// Ephemeral fallback used ONLY in non-production environments if JWT_SECRET is unset
let ephemeralDevSecret = null;

export const isProduction = () => process.env.NODE_ENV === 'production';

/**
 * Redacts passwords, tokens, API keys, OTPs, bank/card values, and connection URI credentials from strings.
 */
export const redactSensitiveText = (input) => {
  if (input === null || input === undefined) return '';
  let text = String(input);

  // Redact MongoDB / URL embedded credentials (protocol://user:pass@host)
  text = text.replace(/([a-zA-Z+]+:\/\/[^:\s/@]+:)([^@\s]+)(@)/g, '$1[REDACTED]$3');

  // Redact sensitive URL query params (?token=..., &key=..., etc.)
  text = text.replace(
    /([?&](?:token|key|apiKey|api_key|secret|password|pass|otp|code|auth|access_token|refresh_token)=)([^&\s"']+)/gi,
    '$1[REDACTED]'
  );

  // Redact Bearer tokens and JWT structures
  text = text.replace(/(Bearer\s+)[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, '$1[REDACTED]');
  text = text.replace(/\beyJ[A-Za-z0-9\-_]{8,}\.[A-Za-z0-9\-_]{8,}\.[A-Za-z0-9\-_]{6,}\b/g, '[REDACTED_JWT]');

  // Redact inline key=value secrets
  text = text.replace(
    /(\b(?:password|passwordHash|secret|jwt_secret|apiKey|gemini_api_key|smtp_pass|otp|cvv|pin|iban|ifsc)\s*[:=]\s*["']?)([^\s,"'&;]+)/gi,
    '$1[REDACTED]'
  );

  return text;
};

export const maskEmail = (email) => {
  if (!email || typeof email !== 'string') return '';
  const clean = email.trim();
  const at = clean.indexOf('@');
  if (at <= 1) return '***' + (at >= 0 ? clean.slice(at) : '');
  return clean.slice(0, 2) + '***' + clean.slice(at);
};

export const maskMobile = (mobile) => {
  if (!mobile) return '';
  const digits = String(mobile).replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return '*'.repeat(Math.max(4, digits.length - 4)) + digits.slice(-4);
};

const SENSITIVE_KEY_RE = /pass|secret|token|jwt|otp|pin|cvv|card|bank|account.?num|ifsc|iban|auth|cookie|api.?key|salt|hash/i;

/**
 * Recursively clones & redacts sensitive keys from structured log objects.
 */
export const redactObject = (obj, depth = 0, seen = new WeakSet()) => {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') return redactSensitiveText(obj);
  if (typeof obj !== 'object') return obj;
  if (depth > 5) return '[MAX_DEPTH]';
  if (seen.has(obj)) return '[CIRCULAR]';
  seen.add(obj);

  if (Array.isArray(obj)) {
    return obj.map((item) => redactObject(item, depth + 1, seen));
  }

  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEY_RE.test(k)) {
      clean[k] = '[REDACTED]';
    } else if (/email/i.test(k) && typeof v === 'string') {
      clean[k] = maskEmail(v);
    } else if (/mobile|phone/i.test(k) && typeof v === 'string') {
      clean[k] = maskMobile(v);
    } else {
      clean[k] = redactObject(v, depth + 1, seen);
    }
  }
  return clean;
};

/**
 * Logs errors server-side with automatic redaction and a correlation reference ID.
 */
export const safeLogError = (context, err, referenceId = '') => {
  const refPrefix = referenceId ? `[Ref:${referenceId}] ` : '';
  const safeMsg = redactSensitiveText(err?.message || (typeof err === 'string' ? err : 'Unknown error'));
  if (!isProduction() && err?.stack) {
    console.error(`${refPrefix}[API Error] ${context}: ${safeMsg}\n${redactSensitiveText(err.stack)}`);
  } else {
    console.error(`${refPrefix}[API Error] ${context}: ${safeMsg}`);
  }
};

/**
 * Returns a strong JWT signing secret consistently across auth controller & middleware.
 * Never falls back to a static guessable string.
 */
export const getJwtSecret = () => {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (isProduction()) {
    throw new Error('FATAL: JWT_SECRET environment variable must be set (minimum 16 characters) in production.');
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(48).toString('hex');
    console.warn('[Security] JWT_SECRET is unset or too short; using an ephemeral CSPRNG secret for this development session.');
  }
  return ephemeralDevSecret;
};

/**
 * Computes allowed CORS origins based on environment configuration.
 */
export const getAllowedOrigins = () => {
  const origins = new Set();

  if (process.env.FRONTEND_URL) {
    origins.add(process.env.FRONTEND_URL.trim().replace(/\/+$/, ''));
  }

  if (process.env.CORS_ORIGINS) {
    process.env.CORS_ORIGINS.split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean)
      .forEach((o) => origins.add(o));
  }

  if (!isProduction()) {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    origins.add('http://localhost:3001');
    origins.add('http://127.0.0.1:3001');
  }

  return origins;
};

/**
 * Sends a safe error response with a unique referenceId.
 * In production, never exposes internal stack traces, DB names, file paths, or raw exception messages.
 */
export const sendServerError = (res, publicMessage, err, status = 500) => {
  const referenceId = res?.req?.id || crypto.randomUUID();
  if (err) {
    safeLogError(publicMessage, err, referenceId);
  }
  res.setHeader('X-Error-Ref', referenceId);

  const clientMessage = isProduction()
    ? 'Something went wrong while processing your request. Please quote the reference ID if contacting support.'
    : publicMessage;

  return res.status(status).json({
    error: clientMessage,
    referenceId
  });
};
