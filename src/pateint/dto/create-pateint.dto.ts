
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreatePatientDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName: string;

  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phoneNumber: string;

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

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  landmark: string;
}
