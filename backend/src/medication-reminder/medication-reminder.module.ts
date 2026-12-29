
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

import { MedicationReminderController } from './medication-reminder.controller';
import { MedicationReminderService } from './medication-reminder.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],
  controllers: [ MedicationReminderController],
  providers: [ MedicationReminderService],
  exports: [MedicationReminderService],
})
export class MedicationReminderModule {}
