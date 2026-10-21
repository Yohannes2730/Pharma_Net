
import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { BETTER_AUTH } from '../auth/auth.module';
import { createAuth } from '../auth/auth';
import { CreatePatientDto } from './dto/create-pateint.dto';

@Injectable()
export class PateintService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(BETTER_AUTH)
    private readonly auth: ReturnType<typeof createAuth>,
  ) {}

  async create(dto: CreatePatientDto) {
    // 1. Create the account through Better Auth.
    const result = await this.auth.api.signUpEmail({
      body: {
        name: `${dto.firstName} ${dto.lastName}`,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        password: dto.password,
        phoneNumber: dto.phoneNumber,
      },
    });

    // 2. Create the patient profile linked to the auth user.
    try {
      const patient = await this.prisma.patientProfile.create({
        data: {
          userId: result.user.id,
          region: dto.region,
          cityZone: dto.cityZone,
          subCity: dto.subCity,
          woreda: dto.woreda,
          streetAddress: dto.streetAddress,
          landmark: dto.landmark,
        },
        select: {
          id: true,
          region: true,
          cityZone: true,
          subCity: true,
          woreda: true,
          streetAddress: true,
          landmark: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNumber: true,
              emailVerified: true,
            },
          },
        },
      });

      return {
        message: 'Registration successful. Verify your email to continue.',
        patient,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A patient profile with these unique details already exists.',
        );
      }

      throw new InternalServerErrorException(
        'The account was created, but the patient profile could not be created. Contact support.',
      );
    }
  }

  async findAll() {
    return this.prisma.patientProfile.findMany({
      select: {
        id: true,
        region: true,
        cityZone: true,
        subCity: true,
        woreda: true,
        streetAddress: true,
        landmark: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phoneNumber: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { id },
      select: {
        id: true,
        region: true,
        cityZone: true,
        subCity: true,
        woreda: true,
        streetAddress: true,
        landmark: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phoneNumber: true,
          },
        },
      },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    return patient;
  }
}
