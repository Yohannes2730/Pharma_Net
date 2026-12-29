
import {
  IsString,
  IsEmail,
  IsOptional,
  IsNumber,
  IsEnum,
  IsBoolean,
  IsArray,
  IsNotEmpty,
  IsUrl,
  MaxLength,
  Min,
  Max,
  Matches,
  ArrayNotEmpty,
} from 'class-validator';
import { PharmacyType } from '@prisma/client';

export class CreatePharmacyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  logo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  licenseNumber: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  tin: string;

  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  region: string;

  @IsString()
  @IsNotEmpty()
  cityZone: string;

  @IsString()
  @IsNotEmpty()
  subCity: string;

  @IsString()
  @IsNotEmpty()
  woreda: string;

  @IsString()
  @IsNotEmpty()
  streetAddress: string;

  @IsString()
  @IsNotEmpty()
  landmark: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  openingTime: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  closingTime: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  daysOfOperation: string[];

  @IsEnum(PharmacyType)
  pharmacyType: PharmacyType;

  @IsOptional()
  @IsBoolean()
  deliveryAvailable?: boolean;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  paymentMethods: string[];
}
