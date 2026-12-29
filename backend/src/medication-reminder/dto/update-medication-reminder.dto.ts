import { IsEnum } from 'class-validator';
import { MedicationReminderStatus } from '@prisma/client';

export class UpdateMedicationReminderDto {
  @IsEnum(MedicationReminderStatus)
  status: MedicationReminderStatus;
}
