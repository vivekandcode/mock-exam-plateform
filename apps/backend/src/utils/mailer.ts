import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter: Transporter | null = null;

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

function getTransporter(): Transporter {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

export async function sendPasswordResetOtpEmail(
  to: string,
  otp: string,
  expiresMinutes = 10
): Promise<void> {
  if (!isSmtpConfigured()) {
    console.log(
      `[DEV MAILER] SMTP is not configured. Password reset OTP for ${to}: ${otp} (expires in ${expiresMinutes} minutes)`
    );
    return;
  }

  const from = env.SMTP_FROM || env.SMTP_USER;
  const transporter = getTransporter();

  const info = await transporter.sendMail({
    from,
    to,
    subject: 'Your Password Reset OTP — Mock Exam Platform',
    text: [
      'You requested a password reset for your Mock Exam Platform account.',
      '',
      `Your 6-digit verification code (OTP) is: ${otp}`,
      '',
      `This code will expire in ${expiresMinutes} minutes.`,
      'If you did not request this, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="margin: 0 0 12px; color: #111827; font-size: 20px;">Password Reset Request</h2>
        <p style="margin: 0 0 16px; color: #4b5563; font-size: 14px; line-height: 1.5;">
          Use the following 6-digit verification code (OTP) to reset your Mock Exam Platform password:
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #f3f4f6; border-radius: 8px; text-align: center; letter-spacing: 8px; font-size: 28px; font-weight: 700; color: #111827;">
          ${otp}
        </div>
        <p style="margin: 0 0 8px; color: #6b7280; font-size: 13px;">
          This code expires in <strong>${expiresMinutes} minutes</strong>.
        </p>
        <p style="margin: 0; color: #6b7280; font-size: 13px;">
          If you did not request a password reset, you can safely ignore this email.
        </p>
      </div>
    `,
  });

  if (!info.accepted || info.accepted.length === 0) {
    throw new Error(`SMTP server did not accept recipient: ${to}`);
  }
}

