import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ArrayMaxSize,
  Matches,
} from 'class-validator';

import {
  MedicationFrequency,
  MedicationDurationUnit,
} from '@prisma/client';

export class CreateMedicationScheduleDto {
  @IsString()
  prescriptionRequestItemId: string;

  @IsString()
  medicineName: string;

  @IsString()
  dosage: string;

  @IsEnum(MedicationFrequency)
  frequency: MedicationFrequency;

  @IsOptional()
  @IsString()
  instructions?: string;

  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { each: true })
  reminderTimes: string[];

  @IsInt()
  @Min(1)
  durationValue: number;

  @IsEnum(MedicationDurationUnit)
  durationUnit: MedicationDurationUnit;

  @IsDateString()
  startDate: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}
