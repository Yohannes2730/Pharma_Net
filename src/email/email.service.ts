
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.getOrThrow<string>('SMTP_HOST'),
      port: Number(this.configService.getOrThrow<string>('SMTP_PORT')),
      secure: this.configService.get<string>('SMTP_SECURE') === 'true',
      auth: {
        user: this.configService.getOrThrow<string>('SMTP_USER'),
        pass: this.configService.getOrThrow<string>('SMTP_PASSWORD'),
      },
    });
  }

  async sendVerificationOtp(
    email: string,
    otp: string,
  ): Promise<void> {
    await this.sendOtpEmail(email, otp, 'EMAIL_VERIFICATION');
  }

  async sendOtpEmail(
    email: string,
    code: string,
    purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET',
  ): Promise<void> {
    const subject =
      purpose === 'EMAIL_VERIFICATION'
        ? 'Verify your Pharma_Net email'
        : 'Reset your Pharma_Net password';

    try {
      await this.transporter.sendMail({
        from: this.configService.getOrThrow<string>('SMTP_FROM'),
        to: email,
        subject,
        text: [
          'Welcome to Pharma_Net!',
          '',
          `Your verification code is: ${code}`,
          '',
          'This code expires in 5 minutes.',
          'Do not share this code with anyone.',
          '',
          'If you did not request this code, you can ignore this email.',
        ].join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
            <h2 style="color:#16794b">Pharma_Net</h2>
            <p>Use the following code to verify your email address:</p>
            <div style="background:#f3f4f6;padding:20px;text-align:center;border-radius:8px">
              <h1 style="letter-spacing:8px;margin:0">${code}</h1>
            </div>
            <p>This code expires in 5 minutes.</p>
            <p><strong>Do not share this code with anyone.</strong></p>
            <p>If you did not request this code, you can ignore this email.</p>
          </div>
        `,
      });

      this.logger.log(`OTP email sent successfully`);
    } catch (error) {
      this.logger.error(
        'Failed to send OTP email',
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to send email. Please try again later.',
      );
    }
  }
}
