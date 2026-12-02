import jwt from 'jsonwebtoken';
import { db } from '../models/db.js';
import { logSecurityAudit } from './security.middleware.js';
import { getJwtSecret, redactSensitiveText } from '../config/security.js';

/**
 * High-Security Authentication Middleware
 * Formulated under post-eMudhra authentication guidelines:
 * - Explicit algorithm pinning (HS256)
 * - Clock skew tolerance bounds
 * - Revocation & suspended status checks
 * - Forensic security audit logging
 */
export const authenticateUser = async (req, res, next) => {
  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
       
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logSecurityAudit('AUTH_UNAUTHORIZED', { ip: clientIp, status: 'REJECTED', details: 'No Bearer token' });
      return res.status(401).json({ error: 'Authentication required. Please log in to proceed.' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      logSecurityAudit('AUTH_EMPTY_TOKEN', { ip: clientIp, status: 'REJECTED' });
      return res.status(401).json({ error: 'Token missing. Please log in.' });
    }

    // Pin algorithm explicitly to HS256 to prevent algorithm confusion exploits
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      clockTolerance: 10 // 10 seconds tolerance for clock skew
    });

    const user = await db.findUserById(decoded.id);

    if (!user) {
      logSecurityAudit('AUTH_UNKNOWN_USER', { ip: clientIp, status: 'REJECTED', details: `ID: ${decoded.id}` });
      return res.status(401).json({ error: 'User session expired or user account not found.' });
    }

    if (user.status === 'suspended') {
      logSecurityAudit('AUTH_SUSPENDED_USER', { userId: user.id, email: user.email, ip: clientIp, status: 'BLOCKED' });
      return res.status(403).json({ error: 'Your account has been suspended by the administrator.' });
    }

    if (!user.isEmailVerified || user.status === 'pending_verification') {
      logSecurityAudit('AUTH_UNVERIFIED_EMAIL', { userId: user.id, email: user.email, ip: clientIp, status: 'BLOCKED' });
      return res.status(403).json({
        error: 'Email verification required. Please click the authentication link sent to your registered email before accessing the platform.',
        requiresEmailVerification: true,
        email: user.email
      });
    }

    req.user = user;
    next();
  } catch (err) {
    logSecurityAudit('AUTH_TOKEN_FAILED', { ip: clientIp, status: 'INVALID', details: redactSensitiveText(err.message) });
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ error: 'Invalid or forged authentication token.' });
  }
};

/**
 * Strict Role-Based Access Control for Administrative Endpoints
 */
export const requireAdmin = async (req, res, next) => {
  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';

  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  if (req.user.role !== 'admin') {
    logSecurityAudit('RBAC_ADMIN_BREACH_ATTEMPT', {
      userId: req.user.id,
      email: req.user.email,
      ip: clientIp,
      status: 'FORBIDDEN',
      details: 'Candidate attempted to access Admin resource'
    });
    return res.status(403).json({
      error: 'Access denied. Administrator privileges are required to access this resource.'
    });
  }

  logSecurityAudit('RBAC_ADMIN_AUTHORIZED', {
    userId: req.user.id,
    email: req.user.email,
    ip: clientIp,
    status: 'AUTHORIZED'
  });

  next();
};

/**
 * Optional Authentication for Public Endpoints with Candidate Context
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
      const user = await db.findUserById(decoded.id);
      if (user && user.status !== 'suspended') {
        req.user = user;
      }
    }
  } catch (err) {
    // Graceful fallback for public requests
  }
  next();
};
