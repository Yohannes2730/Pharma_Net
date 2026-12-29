
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import { createHash } from 'node:crypto';
import multipart from '@fastify/multipart';
import { AppModule } from './app.module';
import { BETTER_AUTH } from './auth/auth.module';
import { RedisService } from './redis/redis.service';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  await app.register(multipart, {
    limits: {
      files: 1,
      fileSize: 10 * 1024 * 1024, // 10 MB
    },
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const auth = app.get(BETTER_AUTH);
  const redisService = app.get(RedisService);
  const fastify = app.getHttpAdapter().getInstance();

  fastify.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',

    preHandler: async (request, reply) => {
      if (request.method !== 'POST') {
        return;
      }

      const pathname = new URL(
        request.url,
        'http://localhost',
      ).pathname;

      const protectedPaths = [
        '/api/auth/email-otp/send-verification-otp',
        '/api/auth/sign-up/email',
      ];

      if (!protectedPaths.includes(pathname)) {
        return;
      }

      const body = request.body as {
        email?: unknown;
      } | undefined;

      if (
        typeof body?.email !== 'string' ||
        !body.email.trim()
      ) {
        return;
      }

      const email = body.email.trim().toLowerCase();

      const emailHash = createHash('sha256')
        .update(email)
        .digest('hex');

      const key = `pharma-net:otp-rate:${emailHash}`;

      const requestCount = await redisService.incrementWithExpiry(
        key,
        600,
      );

      if (requestCount > 3) {
        return reply.code(429).send({
          statusCode: 429,
          message:
            'Too many OTP requests. Please try again after 10 minutes.',
        });
      }
    },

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

      response.headers.forEach((value: string, key: string) => {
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
        if (cookie) {
          reply.header('set-cookie', cookie);
        }
      }

      return reply.send(await response.text());
    },
  });

  const port = Number(process.env.PORT) || 3003;
  await app.listen(port, '0.0.0.0');
}

bootstrap();
