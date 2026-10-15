import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { IsEmail, IsEnum, IsString, Length } from 'class-validator';
import { EmailService } from './email.service';

enum OtpPurpose {
  EMAIL_VERIFICATION = 'EMAIL_VERIFICATION',
  PASSWORD_RESET = 'PASSWORD_RESET',
}

class SendOtpEmailDto {
  @IsEmail()
  email: string;

  @IsString()
  @Length(6, 6)
  code: string;

  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}

@Controller('email')
export class EmailController {
  constructor(private readonly emailService: EmailService) {}

  @Post('send-otp')
  @HttpCode(HttpStatus.OK)
  async sendOtpEmail(@Body() dto: SendOtpEmailDto) {
    await this.emailService.sendOtpEmail(
      dto.email,
      dto.code,
      dto.purpose,
    );

    return {
      message: 'OTP email sent successfully',
    };
  }
}