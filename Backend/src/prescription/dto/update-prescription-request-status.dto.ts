import {
  IsDefined,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PrescriptionRequestStatus } from '@prisma/client';

export class UpdatePrescriptionRequestStatusDto {
  @IsDefined()
  @IsEnum(PrescriptionRequestStatus)
  status: PrescriptionRequestStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  pharmacyNote?: string;
}