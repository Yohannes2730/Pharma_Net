import { Module } from '@nestjs/common';

import { PrescriptionsController } from './prescription.controller';
import { PrescriptionsService } from './prescription.service';

import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { OrderModule } from '../orders/orders.module';
@Module({
  imports: [
    PrismaModule,
    AuthModule,
    OrderModule
  ],
  controllers: [PrescriptionsController],
  providers: [PrescriptionsService],
  exports: [PrescriptionsService],
})
export class PriscriptionModule {}







