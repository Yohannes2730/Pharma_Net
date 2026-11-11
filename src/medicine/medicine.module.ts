
import { Module } from '@nestjs/common';

import { MedicineService } from './medicine.service';
import { MedicineController } from './medicine.controller';

import { AuthModule } from '../auth/auth.module';
import { BetterAuthGuard } from '../auth/guards/better-auth.guard';

@Module({
  imports: [AuthModule],
  controllers: [MedicineController],
  providers: [
    MedicineService,
    BetterAuthGuard,
  ],
})
export class MedicineModule {}
