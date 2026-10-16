
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';

export const createAuth = (
  prisma: PrismaService,
  emailService: EmailService,
) => {
  const baseURL = process.env.BETTER_AUTH_URL;
  const secret = process.env.BETTER_AUTH_SECRET;

  if (!baseURL) {
    throw new Error('BETTER_AUTH_URL is not configured');
  }

  if (!secret || secret.length < 32) {
    throw new Error(
      'BETTER_AUTH_SECRET must be configured with at least 32 characters',
    );
  }

  return betterAuth({
    appName: 'Pharma_Net',

    baseURL,
    secret,

    trustedOrigins: [
      process.env.FRONTEND_URL ?? 'http://localhost:3000',
    ],

    database: prismaAdapter(prisma, {
      provider: 'postgresql',
    }),

    user: {
      additionalFields: {
        firstName: {
          type: 'string',
          required: true,
        },
        lastName: {
          type: 'string',
          required: true,
        },
        phoneNumber: {
          type: 'string',
          required: true,
        },
        role: {
          type: 'string',
          required: false,
          defaultValue: 'PATIENT',
          input: false,
        },
        isActive: {
          type: 'boolean',
          required: false,
          defaultValue: true,
          input: false,
        },
      },
    },

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
    },

    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => {
        await emailService.sendVerificationLink(user.email, url);
      },
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60,
    },

    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
  });
};
