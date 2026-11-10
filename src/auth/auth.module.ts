import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../email/email.module';
import { RedisModule } from '../redis/redis.module';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { RedisService } from '../redis/redis.service';
import { createAuth } from './auth';

export const BETTER_AUTH = 'BETTER_AUTH';

@Module({
  imports: [PrismaModule, EmailModule, RedisModule],
  providers: [
    {
      provide: BETTER_AUTH,
      inject: [PrismaService, EmailService, RedisService],
      useFactory: (
        prisma: PrismaService,
        emailService: EmailService,
        redisService: RedisService,
      ) => createAuth(prisma, emailService, redisService),
    },
  ],
  exports: [BETTER_AUTH],
})
export class AuthModule {}
