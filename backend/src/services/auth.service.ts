import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../lib/errors';
import { prisma } from '../lib/prisma';

function signToken(userId: string, email: string) {
  return jwt.sign({ sub: userId, email }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

async function formatUserResponse(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      userRoles: { include: { role: true } },
    },
  });
  if (!user) throw new NotFoundError('User not found');

  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    status: user.status,
    roles: user.userRoles.map((ur) => ur.role.name),
    profile: user.profile,
    createdAt: user.createdAt,
  };
}

export const authService = {
  async register(input: { email: string; phone?: string; password: string; fullName: string; homeStationCode?: string }) {
    const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
    }

    if (input.phone) {
      const phoneExists = await prisma.user.findUnique({ where: { phone: input.phone } });
      if (phoneExists) {
        throw new ConflictError('An account with this phone number already exists', 'PHONE_EXISTS');
      }
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const passengerRole = await prisma.role.upsert({
      where: { name: 'PASSENGER' },
      update: {},
      create: { name: 'PASSENGER', description: 'Standard railway passenger account' },
    });

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email.toLowerCase(),
          phone: input.phone || null,
          passwordHash,
          fullName: input.fullName,
          profile: {
            create: {
              homeStationCode: input.homeStationCode || 'NDLS',
              preferredLanguage: 'en',
              accessibilityNeeds: 'NONE',
            },
          },
          notificationPref: {
            create: {
              reminderIntervals: '60,40,20,15,5',
            },
          },
          locationPermissions: {
            create: {
              permissionState: 'NOT_ASKED',
              purposeAccepted: false,
            },
          },
        },
      });

      await tx.userRole.create({
        data: { userId: created.id, roleId: passengerRole.id },
      });

      return created;
    });

    const token = signToken(user.id, user.email);
    const profile = await formatUserResponse(user.id);
    return { token, user: profile };
  },

  async login(input: { email: string; password: string }) {
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedError('Your account is currently suspended or inactive', 'ACCOUNT_INACTIVE');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signToken(user.id, user.email);
    const profile = await formatUserResponse(user.id);
    return { token, user: profile };
  },

  async requestOtp(input: { target: string; purpose: 'REGISTER' | 'LOGIN' | 'PASSWORD_RESET' }) {
    const code = String(crypto.randomInt(100000, 999999));
    const otpHash = await bcrypt.hash(code, 8);
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: input.target.toLowerCase() }, { phone: input.target }] },
    });

    await prisma.otpVerification.create({
      data: {
        userId: user?.id ?? null,
        target: input.target.toLowerCase(),
        purpose: input.purpose,
        otpHash,
        expiresAt: new Date(Date.now() + 10 * 60000),
      },
    });

    const isDevOrTest = env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
    return {
      sent: true,
      mode: env.SMS_PROVIDER_API_KEY || env.SMTP_HOST ? 'LIVE_PROVIDER' : 'SANDBOX_OTP_PREVIEW',
      message:
        env.SMS_PROVIDER_API_KEY || env.SMTP_HOST
          ? 'OTP sent to your registered contact.'
          : 'SMS/SMTP provider credentials not configured; using sandbox OTP verification.',
      ...(isDevOrTest ? { devOtpPreview: code } : {}),
    };
  },

  async verifyOtp(input: { target: string; purpose: 'REGISTER' | 'LOGIN' | 'PASSWORD_RESET'; otp: string }) {
    const record = await prisma.otpVerification.findFirst({
      where: {
        target: input.target.toLowerCase(),
        purpose: input.purpose,
        consumed: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestError('OTP has expired or was not found', 'OTP_INVALID');
    }

    const matches = await bcrypt.compare(input.otp, record.otpHash);
    if (!matches) {
      throw new BadRequestError('Incorrect OTP code', 'OTP_MISMATCH');
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { consumed: true },
    });

    if (record.userId) {
      await prisma.user.update({
        where: { id: record.userId },
        data: input.target.includes('@') ? { isEmailVerified: true } : { isPhoneVerified: true },
      });
    }

    return { verified: true };
  },

  async forgotPassword(input: { email: string; newPassword: string; otp: string }) {
    await this.verifyOtp({ target: input.email, purpose: 'PASSWORD_RESET', otp: input.otp });
    const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user) throw new NotFoundError('Account not found');

    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return { reset: true };
  },

  async getMe(userId: string) {
    return formatUserResponse(userId);
  },
};
