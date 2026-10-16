
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import { AppModule } from './app.module';
import { createAuth } from './auth/auth';
import { PrismaService } from './prisma/prisma.service';
import { EmailService } from './email/email.service';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const prisma = app.get(PrismaService);
  const emailService = app.get(EmailService);
  const auth = createAuth(prisma, emailService);

  const fastify = app.getHttpAdapter().getInstance();

  fastify.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    handler: async (request, reply) => {
      const url = new URL(
        request.url,
        `http://${request.headers.host ?? 'localhost'}`,
      );

      const headers = fromNodeHeaders(request.headers);

      const authRequest = new Request(url, {
        method: request.method,
        headers,
        ...(request.method !== 'GET' && request.method !== 'HEAD'
          ? { body: JSON.stringify(request.body ?? {}) }
          : {}),
      });

      const response = await auth.handler(authRequest);

      reply.status(response.status);

      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'set-cookie') {
          reply.header(key, value);
        }
      });

      const responseWithCookies = response.headers as Headers & {
        getSetCookie?: () => string[];
      };

      const cookies = responseWithCookies.getSetCookie?.();

      if (cookies?.length) {
        reply.header('set-cookie', cookies);
      } else {
        const cookie = response.headers.get('set-cookie');
        if (cookie) reply.header('set-cookie', cookie);
      }

      return reply.send(await response.text());
    },
  });

  const port = Number(process.env.PORT) || 3003;
  await app.listen(port, '0.0.0.0');
}

bootstrap();
