import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreatePatientDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  region: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  cityZone: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  subCity: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  woreda: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  streetAddress: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  landmark?: string;
}