
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../email/email.module';
import { RedisModule } from '../redis/redis.module';

import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';

import { createAuth } from './auth';

export const BETTER_AUTH = 'BETTER_AUTH';

@Module({
  imports: [
    PrismaModule,
    EmailModule,
    RedisModule,
  ],
  providers: [
    {
      provide: BETTER_AUTH,
      inject: [
        PrismaService,
        EmailService,
      ],
      useFactory: (
        prisma: PrismaService,
        emailService: EmailService,
      ) => createAuth(prisma, emailService),
    },
  ],
  exports: [BETTER_AUTH],
})
export class AuthModule {}
