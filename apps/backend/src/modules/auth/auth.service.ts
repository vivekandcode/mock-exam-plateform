import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { col, fn, Op, where } from 'sequelize';
import type { AuthResponse, AuthUser } from '@mock-exam/shared-types';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyResetOtpInput,
} from '@mock-exam/validations';
import { PasswordResetOtp, Permission, Role, sequelize, User } from '../../database/sequelize.js';
import { mapUserToAuthUser } from '../../middlewares/auth.middleware.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/jwt.js';
import { sendPasswordResetOtpEmail } from '../../utils/mailer.js';

const SALT_ROUNDS = 10;
const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

function isOtpHashMatch(otp: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashOtp(otp), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  if (candidate.length !== stored.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidate, stored);
}

class HttpError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const ROLE_PERMISSION_INCLUDE = [
  {
    model: Role,
    as: 'role',
    include: [
      {
        model: Permission,
        as: 'permissions',
        attributes: ['name'],
        through: { attributes: [] },
      },
    ],
  },
];

export class AuthService {
  public async register(input: RegisterInput): Promise<AuthResponse> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existing = await User.findOne({
      where: where(fn('LOWER', col('email')), normalizedEmail),
    });
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists');
    }

    const userRole = await Role.findOne({
      where: { name: 'USER' },
      include: [
        {
          model: Permission,
          as: 'permissions',
          attributes: ['name'],
          through: { attributes: [] },
        },
      ],
    });
    if (!userRole) {
      throw new HttpError(500, 'Default USER role is not seeded in the database');
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

    const created = await User.create({
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: normalizedEmail,
      passwordHash,
      roleId: userRole.id,
      preferredLanguage: input.preferredLanguage ?? 'en',
    });

    created.role = userRole;
    const authUser = mapUserToAuthUser(created) as AuthUser;

    return {
      user: authUser,
      accessToken: signAccessToken(authUser.id, authUser.role),
      refreshToken: signRefreshToken(authUser.id, authUser.role),
    };
  }

  public async login(input: LoginInput): Promise<AuthResponse> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await User.findOne({
      where: where(fn('LOWER', col('email')), normalizedEmail),
      include: ROLE_PERMISSION_INCLUDE,
    });

    if (!user) {
      throw new HttpError(401, 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new HttpError(403, 'Your account has been deactivated');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new HttpError(401, 'Invalid email or password');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const authUser = mapUserToAuthUser(user) as AuthUser;

    return {
      user: authUser,
      accessToken: signAccessToken(authUser.id, authUser.role),
      refreshToken: signRefreshToken(authUser.id, authUser.role),
    };
  }

  public async refresh(refreshToken: string): Promise<AuthResponse> {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new HttpError(401, 'Invalid or expired refresh token');
    }

    const user = await User.findByPk(payload.sub, {
      include: ROLE_PERMISSION_INCLUDE,
    });

    if (!user || !user.isActive) {
      throw new HttpError(401, 'Invalid or inactive account');
    }

    const authUser = mapUserToAuthUser(user) as AuthUser;

    return {
      user: authUser,
      accessToken: signAccessToken(authUser.id, authUser.role),
      refreshToken: signRefreshToken(authUser.id, authUser.role),
    };
  }

  public async getMe(userId: string): Promise<AuthUser> {
    const user = await User.findByPk(userId, {
      include: ROLE_PERMISSION_INCLUDE,
    });

    if (!user || !user.isActive) {
      throw new HttpError(404, 'User not found');
    }

    return mapUserToAuthUser(user) as AuthUser;
  }

  public async forgotPassword(input: ForgotPasswordInput): Promise<{ message: string }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const genericMessage =
      'If an account with that email exists, a 6-digit OTP has been sent to it.';

    const user = await User.findOne({
      where: where(fn('LOWER', col('email')), normalizedEmail),
    });

    if (!user || !user.isActive) {
      return { message: genericMessage };
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await PasswordResetOtp.update(
      { usedAt: new Date() },
      {
        where: {
          userId: user.id,
          usedAt: { [Op.is]: null },
        },
      }
    );

    const otpRecord = await PasswordResetOtp.create({
      userId: user.id,
      otpHash,
      attempts: 0,
      expiresAt,
    });

    try {
      await sendPasswordResetOtpEmail(user.email, otp, OTP_EXPIRY_MINUTES);
    } catch (error) {
      console.error('Failed to send password reset OTP email:', error);
      otpRecord.usedAt = new Date();
      await otpRecord.save();
      throw new HttpError(
        500,
        'Something went wrong while sending the OTP email. Please try again.'
      );
    }

    return { message: genericMessage };
  }

  public async verifyResetOtp(input: VerifyResetOtpInput): Promise<{ valid: boolean }> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await User.findOne({
      where: where(fn('LOWER', col('email')), normalizedEmail),
    });

    if (!user || !user.isActive) {
      throw new HttpError(400, 'Invalid or expired OTP');
    }

    const otpRecord = await PasswordResetOtp.findOne({
      where: {
        userId: user.id,
        usedAt: { [Op.is]: null },
      },
      order: [['createdAt', 'DESC']],
    });

    if (!otpRecord || otpRecord.expiresAt.getTime() < Date.now()) {
      throw new HttpError(400, 'OTP has expired. Please request a new code.');
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      throw new HttpError(
        429,
        'Too many invalid attempts. Please request a new OTP.'
      );
    }

    if (!isOtpHashMatch(input.otp, otpRecord.otpHash)) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      throw new HttpError(400, 'Invalid OTP. Please check the code and try again.');
    }

    return { valid: true };
  }

  public async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    if (!sequelize) {
      throw new HttpError(500, 'Database is not configured');
    }

    const normalizedEmail = input.email.trim().toLowerCase();

    await sequelize.transaction(async (transaction) => {
      const user = await User.findOne({
        where: where(fn('LOWER', col('email')), normalizedEmail),
        transaction,
      });

      if (!user || !user.isActive) {
        throw new HttpError(400, 'Invalid or expired OTP');
      }

      const otpRecord = await PasswordResetOtp.findOne({
        where: {
          userId: user.id,
          usedAt: { [Op.is]: null },
        },
        order: [['createdAt', 'DESC']],
        transaction,
      });

      if (!otpRecord || otpRecord.expiresAt.getTime() < Date.now()) {
        throw new HttpError(400, 'OTP has expired. Please request a new code.');
      }

      if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
        throw new HttpError(
          429,
          'Too many invalid attempts. Please request a new OTP.'
        );
      }

      if (!isOtpHashMatch(input.otp, otpRecord.otpHash)) {
        otpRecord.attempts += 1;
        await otpRecord.save({ transaction });
        throw new HttpError(400, 'Invalid OTP. Please check the code and try again.');
      }

      const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
      user.passwordHash = passwordHash;
      await user.save({ transaction });

      otpRecord.usedAt = new Date();
      await otpRecord.save({ transaction });
    });

    return { message: 'Your password has been reset successfully.' };
  }
}

export const authService = new AuthService();
