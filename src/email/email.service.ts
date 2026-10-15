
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
      secure:
        this.configService.get<string>('SMTP_SECURE') === 'true',
      auth: {
        user: this.configService.getOrThrow<string>('SMTP_USER'),
        pass: this.configService.getOrThrow<string>('SMTP_PASSWORD'),
      },
    });
  }

  async sendVerificationLink(
    email: string,
    url: string,
  ): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.configService.getOrThrow<string>('SMTP_FROM'),
        to: email,
        subject: 'Verify your Pharma_Net email',
        text: [
          'Welcome to Pharma_Net!',
          'Open the following link to verify your email:',
          url,
          'If you did not create this account, ignore this email.',
        ].join('\n\n'),
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 480px;">
            <h2>Pharma_Net</h2>
            <p>Welcome! Please verify your email address.</p>
            <p>
              <a href="${url}"
                 style="display:inline-block;padding:12px 18px;
                        background:#16794b;color:#fff;
                        text-decoration:none;border-radius:6px">
                Verify email
              </a>
            </p>
            <p>If the button does not work, open this link:</p>
            <p><a href="${url}">Verify my email</a></p>
            <p>If you did not create this account, ignore this email.</p>
          </div>
        `,
      });

      this.logger.log('Verification email sent successfully');
    } catch (error) {
      this.logger.error(
        'Failed to send verification email',
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to send verification email. Please try again later.',
      );
    }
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
        text: `Your Pharma_Net code is ${code}. It expires in 5 minutes. Do not share it.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 480px;">
            <h2>Pharma_Net</h2>
            <p>Your verification code is:</p>
            <h1 style="letter-spacing: 6px;">${code}</h1>
            <p>This code expires in 5 minutes. Do not share it.</p>
          </div>
        `,
      });

      this.logger.log('OTP email sent successfully');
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
