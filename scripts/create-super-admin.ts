
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { BETTER_AUTH } from '../src/auth/auth.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { UserRole } from '@prisma/client';

async function bootstrap() {
  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const firstName = process.env.SUPER_ADMIN_FIRST_NAME;
  const lastName = process.env.SUPER_ADMIN_LAST_NAME;
  const phoneNumber = process.env.SUPER_ADMIN_PHONE;

  if (!email || !password || !firstName || !lastName || !phoneNumber) {
    throw new Error('Missing Super Admin environment variables.');
  }

  if (password.length < 12) {
    throw new Error('Super Admin password must be at least 12 characters.');
  }

  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const prisma = app.get(PrismaService);
    const auth = app.get(BETTER_AUTH);
``
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error(
        'This email already exists. Script stopped without changing its role.',
      );
    }

    const result = await auth.api.signUpEmail({
      body: {
        name: `${firstName} ${lastName}`,
        firstName,
        lastName,
        email,
        password,
        phoneNumber,
      },
    });

    if (!result?.user?.id) {
      throw new Error('Better Auth did not return the created user.');
    }

    await prisma.user.update({
      where: { id: result.user.id },
      data: {
        role: UserRole.SUPER_ADMIN,
        isActive: true,
      },
    });

    console.log('Super Admin account created successfully.');
    console.log(`Email: ${email}`);
    console.log('Verify the email before logging in if verification is required.');
  } finally {
    await app.close();
  }
}

bootstrap().catch((error) => {
  console.error('Super Admin bootstrap failed:', error.message);
  process.exitCode = 1;
});
