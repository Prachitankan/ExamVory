import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../models/db.js';
import {
  isValidEmail,
  isValidMobile,
  normalizeMobile,
  generateVerificationToken
} from '../utils/validators.js';
import { sendVerificationEmail } from '../utils/mailer.js';
import { logSecurityAudit } from '../middleware/security.middleware.js';
import { getJwtSecret, sendServerError } from '../config/security.js';

/**
 * Register Candidate - INITIATE REGISTRATION
 * User registration is NOT completed at this step.
 * User data is held in PendingRegistration until the candidate clicks the verification link in their email.
 * On clicking the verification link, registration is finalized as the last step.
 */
export const register = async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';

  try {
    const { name, email, mobile, password, targetExam } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Full name is required.' });
    }

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({
        error: 'Please provide a valid email address (e.g., student@domain.com).'
      });
    }

    if (!mobile || !isValidMobile(mobile)) {
      return res.status(400).json({
        error: 'Please provide a valid 10-digit mobile number (e.g., 9876543210).'
      });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/;

    if (!password || !passwordRegex.test(password)) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.'
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = normalizeMobile(mobile);

    // 1. Check if email already registered in completed users collection
    const existingByEmail = await db.findUserByEmail(cleanEmail);
    if (existingByEmail) {
      logSecurityAudit('REGISTER_DUPLICATE_EMAIL', { email: cleanEmail, ip: clientIp, status: 'REJECTED' });
      return res.status(400).json({
        error: 'An account with this email address already exists. Please login instead.'
      });
    }

    // 2. Check if mobile already registered in completed users collection
    const existingByMobile = await db.findUserByMobile(cleanMobile);
    if (existingByMobile) {
      logSecurityAudit('REGISTER_DUPLICATE_MOBILE', { mobile: cleanMobile, ip: clientIp, status: 'REJECTED' });
      return res.status(400).json({
        error: 'An account with this mobile number already exists. Please login instead.'
      });
    }

    // 3. Generate high-entropy 256-bit CSPRNG Verification Token
    const verificationToken = generateVerificationToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // 4. Hash password with bcrypt (production work factor 12)
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    // 5. Save strictly to Pending Registration store (USER IS NOT CREATED IN USERS COLLECTION YET)
    await db.savePendingRegistration({
      token: verificationToken,
      name: name.trim(),
      email: cleanEmail,
      mobile: cleanMobile,
      passwordHash,
      targetExam: targetExam || 'Assistant Section Officer (ASO)',
      avatar: name.trim().split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
      registeredIp: clientIp,
      expiresAt
    });

    logSecurityAudit('REGISTER_PENDING_DISPATCHED', {
      email: cleanEmail,
      mobile: cleanMobile,
      ip: clientIp,
      status: 'PENDING_EMAIL_VERIFICATION'
    });

    // 6. Build the verification link
    const rawFrontendUrl = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
    if (!rawFrontendUrl && process.env.NODE_ENV === 'production') {
      console.error('[Auth] FRONTEND_URL is not configured in production; verification link cannot be generated.');
      return res.status(503).json({
        error: 'Email verification service is temporarily unavailable. Please contact support.'
      });
    }
    const frontendUrl = rawFrontendUrl || 'http://localhost:3000';
    const verificationLink = `${frontendUrl}/verify-email?token=${verificationToken}&email=${encodeURIComponent(cleanEmail)}`;

    // 7. Dispatch verification email via SMTP
    const mailResult = await sendVerificationEmail({
      name: name.trim(),
      email: cleanEmail,
      verificationLink,
      token: verificationToken
    });

    let message = 'A verification link has been sent to your email address. Please click the link in your email to complete your registration.';
    if (mailResult && !mailResult.success) {
      message = mailResult.notConfigured
        ? 'Registration initiated, but email delivery is not configured yet on the server. Please contact the administrator.'
        : 'Registration initiated, but the verification email could not be delivered right now. Please contact support or try resending.';
    }

    return res.status(200).json({
      message,
      requiresEmailVerification: true,
      email: cleanEmail,
      emailDelivered: Boolean(mailResult?.success),
      emailWarning: !mailResult?.success ? 'Verification email could not be dispatched automatically. Check server SMTP configuration.' : null
    });
  } catch (err) {
    return sendServerError(res, 'Server error during registration', err);
  }
};

/**
 * Verify Account via Email Authentication Link
 * THIS IS THE FINAL STEP OF REGISTRATION:
 * When the candidate clicks the link in their email, their user account is created in the database.
 */
export const verifyEmail = async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';

  try {
    const token = req.query.token || req.body.token;
    const email = req.query.email || req.body.email;

    if (!token && !email) {
      return res.status(400).json({ error: 'Verification token and email are required.' });
    }

    // 1. Look up in pending registrations
    let pending = null;
    if (token) {
      pending = await db.findPendingRegistrationByToken(token);
    }
    if (!pending && email) {
      pending = await db.findPendingRegistrationByEmail(email);
    }

    // 2. Pending registration found -> FINAL REGISTRATION STEP
    if (pending) {
      // Check expiration (24h)
      if (new Date() > new Date(pending.expiresAt)) {
        logSecurityAudit('VERIFY_EMAIL_EXPIRED', { email: pending.email, ip: clientIp, status: 'EXPIRED' });
        return res.status(400).json({
          error: 'This verification link has expired. Please register again to receive a fresh verification link.',
          isExpired: true,
          email: pending.email
        });
      }

      // Check if user was already created
      let userDoc = await db.findUserByEmail(pending.email);

      if (!userDoc) {
        // FINALIZE REGISTRATION: Insert into users collection as the last step!
        userDoc = await db.createUser({
          name: pending.name,
          email: pending.email,
          mobile: pending.mobile,
          passwordHash: pending.passwordHash,
          role: 'candidate',
          targetExam: pending.targetExam,
          avatar: pending.avatar,
          status: 'active',
          isEmailVerified: true,
          isMobileVerified: true,
          registeredIp: pending.registeredIp,
          lastLoginAt: new Date().toISOString()
        });
      } else {
        // If already exists, mark active & verified
        userDoc = await db.updateUser(userDoc.id, {
          isEmailVerified: true,
          status: 'active',
          lastLoginAt: new Date().toISOString()
        });
      }

      // Remove from pending registrations
      await db.deletePendingRegistration(pending.token);

      logSecurityAudit('REGISTRATION_COMPLETED_SUCCESS', {
        userId: userDoc.id,
        email: userDoc.email,
        ip: clientIp,
        status: 'ACTIVATED'
      });

      // Issue JWT session token
      const authToken = jwt.sign(
        {
          id: userDoc.id,
          email: userDoc.email,
          role: userDoc.role,
          name: userDoc.name
        },
        getJwtSecret(),
        {
          algorithm: 'HS256',
          expiresIn: '7d',
          jwtid: crypto.randomUUID()
        }
      );

      return res.json({
        message: 'Registration completed successfully! Your email is verified and your account is now active.',
        token: authToken,
        user: {
          id: userDoc.id,
          name: userDoc.name,
          email: userDoc.email,
          mobile: userDoc.mobile,
          role: userDoc.role,
          avatar: userDoc.avatar,
          targetExam: userDoc.targetExam,
          isEmailVerified: true,
          status: 'active'
        }
      });
    }

    // 3. If not in pending, check if user is already registered in users collection
    let existingUser = null;
    if (email) {
      existingUser = await db.findUserByEmail(email);
    }
    if (existingUser && existingUser.isEmailVerified && existingUser.status === 'active') {
      const existingToken = jwt.sign(
        {
          id: existingUser.id,
          email: existingUser.email,
          role: existingUser.role,
          name: existingUser.name
        },
        getJwtSecret(),
        {
          algorithm: 'HS256',
          expiresIn: '7d',
          jwtid: crypto.randomUUID()
        }
      );

      return res.json({
        message: 'Your registration is already completed. Welcome back!',
        alreadyVerified: true,
        token: existingToken,
        user: {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
          avatar: existingUser.avatar,
          targetExam: existingUser.targetExam,
          isEmailVerified: true,
          status: 'active'
        }
      });
    }

    logSecurityAudit('VERIFY_EMAIL_UNKNOWN', { ip: clientIp, status: 'REJECTED' });
    return res.status(404).json({
      error: 'Invalid or expired verification link. Please register to create an account.'
    });
  } catch (err) {
    return sendServerError(res, 'Server error during email verification', err);
  }
};

/**
 * Resend Email Verification Link
 */
export const resendVerificationLink = async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';

  try {
    const { email } = req.body;
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid registered email address.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check if user already registered & active
    const user = await db.findUserByEmail(cleanEmail);
    if (user && user.isEmailVerified && user.status === 'active') {
      return res.status(400).json({ error: 'This account is already registered and verified. Please log in directly.' });
    }

    // 2. Check pending registration
    const pending = await db.findPendingRegistrationByEmail(cleanEmail);
    if (!pending) {
      return res.status(404).json({
        error: 'No pending registration found for this email address. Please fill out the registration form.'
      });
    }

    const token = generateVerificationToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await db.savePendingRegistration({
      ...pending,
      token,
      expiresAt
    });

    const rawFrontendUrl = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
    if (!rawFrontendUrl && process.env.NODE_ENV === 'production') {
      console.error('[Auth] FRONTEND_URL is not configured in production; verification link cannot be generated.');
      return res.status(503).json({
        error: 'Email verification service is temporarily unavailable. Please contact support.'
      });
    }
    const frontendUrl = rawFrontendUrl || 'http://localhost:3000';
    const verificationLink = `${frontendUrl}/verify-email?token=${token}&email=${encodeURIComponent(cleanEmail)}`;

    const mailResult = await sendVerificationEmail({
      name: pending.name,
      email: cleanEmail,
      verificationLink,
      token
    });

    logSecurityAudit('VERIFICATION_LINK_RESENT', { email: cleanEmail, ip: clientIp, status: 'SUCCESS' });

    let message = 'A fresh verification link has been sent to your email address.';
    if (mailResult && !mailResult.success) {
      message = mailResult.notConfigured
        ? 'Email delivery is not configured yet on the server. Please contact the administrator.'
        : 'Verification email could not be delivered automatically. Please check SMTP configuration.';
    }

    return res.json({
      message,
      emailDelivered: Boolean(mailResult?.success),
      emailWarning: !mailResult?.success ? 'Verification email delivery unavailable.' : null
    });
  } catch (err) {
    return sendServerError(res, 'Failed to resend verification link', err);
  }
};

/**
 * Login user with Email or Mobile + Password
 * Supports candidate and admin authentication with cryptographically signed tokens
 */
export const login = async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';

  try {
    const { identifier, email, mobile, password } = req.body;

    const loginInput = (identifier || email || mobile || '').trim();

    if (!loginInput || !password) {
      return res.status(400).json({
        error: 'Please enter both your email/mobile and your password.'
      });
    }

    // Look up user by email or mobile (explicitly request passwordHash only for credential check)
    let user = null;
    if (isValidEmail(loginInput)) {
      user = await db.findUserByEmail(loginInput, { includePasswordHash: true });
    } else {
      user = await db.findUserByMobile(loginInput, { includePasswordHash: true }) ||
        await db.findUserByEmail(loginInput, { includePasswordHash: true });
    }

    if (!user) {
      // Check if candidate initiated registration but hasn't completed email verification
      let pending = null;
      if (isValidEmail(loginInput)) {
        pending = await db.findPendingRegistrationByEmail(loginInput);
      }
      if (pending) {
        logSecurityAudit('LOGIN_PENDING_REGISTRATION', { email: pending.email, ip: clientIp, status: 'PENDING_REGISTRATION' });
        return res.status(403).json({
          error: 'Your registration is not completed yet. Please click the verification link sent to your email to complete registration.',
          requiresEmailVerification: true,
          email: pending.email
        });
      }

      logSecurityAudit('LOGIN_FAILED_NOT_FOUND', { ip: clientIp, details: 'Unknown login identifier', status: 'FAILED' });
      return res.status(401).json({
        error: 'Invalid credentials. No user found matching the provided email or mobile number.'
      });
    }

    if (user.status === 'suspended') {
      logSecurityAudit('LOGIN_FAILED_SUSPENDED', { userId: user.id, email: user.email, ip: clientIp, status: 'BLOCKED' });
      return res.status(403).json({
        error: 'Your account has been suspended. Please contact the administrator.'
      });
    }

    // Password verification
    let isMatch = false;
    if (user.passwordHash) {
      isMatch = await bcrypt.compare(password, user.passwordHash);
    }

    if (!isMatch) {
      logSecurityAudit('LOGIN_FAILED_PASSWORD', { userId: user.id, email: user.email, ip: clientIp, status: 'FAILED' });
      return res.status(401).json({
        error: 'Invalid credentials. Password does not match our records.'
      });
    }

    // Check email verification status - user cannot log in before verifying via email authentication link
    if (!user.isEmailVerified || user.status === 'pending_verification') {
      logSecurityAudit('LOGIN_UNVERIFIED_EMAIL', { userId: user.id, email: user.email, ip: clientIp, status: 'UNVERIFIED' });
      return res.status(403).json({
        error: 'Your email has not been verified yet. Please click the authentication link sent to your registered email address before accessing the website.',
        requiresEmailVerification: true,
        email: user.email
      });
    }

    // Record login timestamp, IP and count for non-repudiation
    const updated = await db.updateUser(user.id, {
      lastLoginAt: new Date().toISOString(),
      lastLoginIp: clientIp,
      loginCount: (user.loginCount || 0) + 1
    });

    logSecurityAudit('LOGIN_SUCCESS', {
      userId: updated.id,
      email: updated.email,
      role: updated.role,
      ip: clientIp,
      status: 'SUCCESS'
    });

    // Calculate user streak for instant display
    const streakData = await db.calculateUserStreak(user.id);

    // Sign JWT Token with pinned algorithm HS256 & unique JTI
    const token = jwt.sign(
      {
        id: updated.id,
        email: updated.email,
        role: updated.role,
        name: updated.name
      },
      getJwtSecret(),
      {
        algorithm: 'HS256',
        expiresIn: '7d',
        jwtid: crypto.randomUUID()
      }
    );

    return res.json({
      message: 'Logged in successfully',
      token,
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        mobile: updated.mobile,
        role: updated.role,
        avatar: updated.avatar,
        targetExam: updated.targetExam,
        isEmailVerified: updated.isEmailVerified,
        isMobileVerified: updated.isMobileVerified,
        status: updated.status,
        loginCount: updated.loginCount,
        lastLoginAt: updated.lastLoginAt
      },
      streak: streakData
    });
  } catch (err) {
    return sendServerError(res, 'Server error during login', err);
  }
};

/**
 * Get Current User Profile and Streak
 */
export const getCurrentUser = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const streakData = await db.calculateUserStreak(user.id);

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        avatar: user.avatar,
        targetExam: user.targetExam,
        status: user.status,
        isEmailVerified: user.isEmailVerified,
        isMobileVerified: user.isMobileVerified,
        loginCount: user.loginCount,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt
      },
      streak: streakData
    });
  } catch (err) {
    return sendServerError(res, 'Failed to retrieve user profile', err);
  }
};
