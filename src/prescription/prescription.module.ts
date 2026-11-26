import { Module } from '@nestjs/common';

import { PrescriptionsController } from './prescription.controller';
import { PrescriptionsService } from './prescription.service';

import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],
  controllers: [PrescriptionsController],
  providers: [PrescriptionsService],
  exports: [PrescriptionsService],
})
export class PriscriptionModule {}