
import {
  IsDefined,
  IsEnum,
  IsOptional,
  IsString,
  ValidateIf,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

import { PrescriptionRequestType } from '@prisma/client';

export class CreatePrescriptionRequestDto {
  @IsString()
  @IsNotEmpty()
  pharmacyId: string;

  @IsDefined()
  @IsEnum(PrescriptionRequestType)
  requestType: PrescriptionRequestType;

  @ValidateIf(
    (dto) =>
      dto.requestType === PrescriptionRequestType.DELIVERY,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  patientNote?: string;
}
