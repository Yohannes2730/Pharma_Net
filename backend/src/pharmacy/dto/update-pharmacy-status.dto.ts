
import {
  IsEnum,
  IsOptional,
  IsString,
  IsNotEmpty,
  ValidateIf,
} from 'class-validator';
import { PharmacyStatus } from '@prisma/client';

export class UpdatePharmacyStatusDto {
  @IsEnum(PharmacyStatus)
  status: PharmacyStatus;

  @ValidateIf((dto) => dto.status === PharmacyStatus.REJECTED)
  @IsString()
  @IsNotEmpty()
  rejectionReason?: string;
}
