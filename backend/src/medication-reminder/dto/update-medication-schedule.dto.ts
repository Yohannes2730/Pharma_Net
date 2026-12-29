import { PartialType } from '@nestjs/mapped-types';
import { CreateMedicationScheduleDto } from './create-medication-schedule.dto';

export class UpdateMedicationScheduleDto extends PartialType(
  CreateMedicationScheduleDto,
) {}
