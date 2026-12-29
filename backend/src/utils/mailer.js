import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import { maskEmail, redactSensitiveText } from '../config/security.js';

dotenv.config();

/**
 * Creates and caches the Nodemailer SMTP Transporter
 */
let transporter = null;

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT, 10);
  const user = (process.env.SMTP_USER || process.env.SMTP_EMAIL || '').trim();
  // Strip spaces if user pasted 16-character Google App Password (e.g., "abcd efgh ijkl mnop")
  const rawPass = (process.env.SMTP_PASS || process.env.SMTP_PASSWORD || '').trim();
  const pass = rawPass.replace(/\s+/g, '');
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const service = process.env.SMTP_SERVICE || (user.endsWith('@gmail.com') || host.includes('gmail') ? 'gmail' : null);

  if (!user || !pass) {
    return null;
  }

  if (service === 'gmail') {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass }
    });
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false
    }
  });
}

/**
 * Sends Verification Email using SMTP
 */
export async function sendVerificationEmail({ name, email, verificationLink, token }) {
  const fromAddress = process.env.SMTP_FROM || `"Examvory" <${process.env.SMTP_USER}>`;
  const mailTransporter = getTransporter();

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Complete Your Registration - Examvory</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b0f19; margin: 0; padding: 20px; color: #f1f5f9; }
    .container { max-width: 580px; margin: 0 auto; background: #131b2e; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
    .header { background: linear-gradient(135deg, #4f46e5, #3b82f6); padding: 32px 24px; text-align: center; }
    .header h1 { margin: 0; color: #ffffff; font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
    .header p { margin: 8px 0 0 0; color: #e0e7ff; font-size: 14px; }
    .content { padding: 32px 24px; line-height: 1.6; }
    .greeting { font-size: 16px; font-weight: 700; color: #ffffff; margin-bottom: 12px; }
    .message { font-size: 14px; color: #cbd5e1; margin-bottom: 24px; }
    .btn-container { text-align: center; margin: 30px 0; }
    .btn { display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #4f46e5, #6366f1); color: #ffffff !important; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 15px; box-shadow: 0 4px 15px rgba(99, 102, 241, 0.4); }
    .fallback { background: #0f172a; padding: 16px; border-radius: 8px; border: 1px solid #1e293b; margin-top: 24px; }
    .fallback p { margin: 0 0 6px 0; font-size: 12px; color: #94a3b8; }
    .fallback a { font-size: 12px; color: #38bdf8; word-break: break-all; }
    .footer { padding: 20px 24px; background: #090d16; border-top: 1px solid #1e293b; text-align: center; font-size: 12px; color: #64748b; }
    .badge { display: inline-block; padding: 4px 10px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border-radius: 6px; font-size: 12px; font-weight: 600; margin-bottom: 16px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Examvory</h1>
      <p>Official Government Exam CBT Simulation & Rank Portal</p>
    </div>
    <div class="content">
      <div class="greeting">Hello, ${name || 'Aspirant'}!</div>
      <div class="badge">Registration Step Required</div>
      <div class="message">
        Thank you for initiating your registration on Examvory. To complete your account creation and begin practicing 100% free authentic CBT shift mock papers, please verify your email address below.
      </div>
      <div class="btn-container">
        <a href="${verificationLink}" class="btn" target="_blank">Verify Email & Complete Registration →</a>
      </div>
      <div class="message" style="font-size: 13px; color: #94a3b8;">
        ⚠️ <strong>Note:</strong> Your registration is NOT complete until this link is clicked. This verification link will expire in <strong>24 hours</strong>.
      </div>
      <div class="fallback">
        <p>If the button above does not work, copy and paste this URL into your web browser:</p>
        <a href="${verificationLink}">${verificationLink}</a>
      </div>
    </div>
    <div class="footer">
      If you did not request this registration, please ignore this email.<br>
      © 2026 Examvory. All rights reserved.
    </div>
  </div>
</body>
</html>
  `;

  // 1. If SMTP is configured, send actual email
  if (mailTransporter) {
    try {
      console.log(`[SMTP Mailer] Dispatching verification email via SMTP to: ${maskEmail(email)}...`);
      const info = await mailTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject: 'Complete Your Registration - Examvory',
        text: `Hello ${name || 'Aspirant'},\n\nPlease complete your registration on Examvory by clicking this link:\n${verificationLink}\n\nThis link expires in 24 hours.\n\nThank you,\nExamvory Team`,
        html: htmlContent
      });

      console.log(`✅ [SMTP Mailer] Verification email successfully sent! MessageId: ${info.messageId}`);
      return {
        success: true,
        messageId: info.messageId,
        smtp: true
      };
    } catch (err) {
      const isBadCreds = err.message.includes('535') || err.message.includes('BadCredentials') || err.message.includes('Username and Password not accepted');
      console.error(`❌ [SMTP Mailer] SMTP delivery failed: ${redactSensitiveText(err.message)}`);
      if (isBadCreds) {
        console.error(`\n⚠️  [GMAIL AUTHENTICATION NOTICE]`);
        console.error(`   Google rejected SMTP login for "${process.env.SMTP_USER}".`);
        console.error(`   Google accounts DO NOT allow normal account passwords for SMTP.`);
        console.error(`   To send live emails with Gmail, you must use a 16-character 'App Password':`);
        console.error(`   👉 1. Open: https://myaccount.google.com/apppasswords`);
        console.error(`   👉 2. Create an app name (e.g. "Examvory")`);
        console.error(`   👉 3. Copy the 16-character generated password (e.g. "abcd efgh ijkl mnop")`);
        console.error(`   👉 4. Paste it into backend/.env as SMTP_PASS=abcdefghijklmnop\n`);
      }
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[SMTP Mailer] Fallback link logged below (token redacted):`);
        console.log(`🔗 Verification Link: ${redactSensitiveText(verificationLink)}`);
      }

      return {
        success: false,
        smtp: true,
        error: 'SMTP delivery error',
        isAppPasswordError: isBadCreds
      };
    }
  } else {
    if (process.env.NODE_ENV === 'production') {
      console.error('[SMTP Mailer] SMTP credentials (SMTP_USER / SMTP_PASS) are not configured in production.');
      return {
        success: false,
        smtp: false,
        notConfigured: true,
        error: 'SMTP email service is not configured on the server.'
      };
    }
    console.log(`\nℹ️  [SMTP Mailer] SMTP credentials not set in .env (SMTP_USER / SMTP_PASS).`);
    console.log(`[SMTP Mailer] Simulated email dispatch logged below:`);
  }

  // Always log to console for visibility
  console.log(`==================================================`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`📧 [VERIFICATION EMAIL SENT TO: ${maskEmail(email)}]`);
    console.log(`👤 Name: ${name}`);
    console.log(`🔗 Verification Link: ${redactSensitiveText(verificationLink)}`);
    console.log(`==================================================\n`);
  }

  return {
    success: true,
    smtp: false,
    simulated: true
  };
}
