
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

const patientSelect = {
  id: true,
  region: true,
  cityZone: true,
  subCity: true,
  woreda: true,
  streetAddress: true,
  landmark: true,
  createdAt: true,
  updatedAt: true,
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
} satisfies Prisma.PatientProfileSelect;

@Injectable()
export class PateintService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(BETTER_AUTH)
    private readonly auth: ReturnType<typeof createAuth>,
  ) {}

  /**
   * Register a patient account through Better Auth
   * and create the associated patient profile.
   */
  async create(dto: CreatePatientDto) {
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
        select: patientSelect,
      });

      return {
        message:
          'Registration successfully. Verify your email to continue.',
        patient,
      };
    } catch (error: unknown) {
      // The account already exists or a unique constraint was violated.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A patient profile with these unique details already exists.',
        );
      }

      // The Better Auth account may already exist at this point.
      // Do not expose database details to the client.
      throw new InternalServerErrorException(
        'The account was created, but the patient profile could not be created. Contact support.',
      );
    }
  }
  /**
   * List all patient profiles.
   * The controller must restrict this endpoint to SUPER_ADMIN.
   */
  async findAll() {
    return this.prisma.patientProfile.findMany({
      select: patientSelect,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }
  
  //Return the authenticated user's own patient profile.
  
  async findMyProfile(userId: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
      select: patientSelect,
    });

    if (!patient) {
      throw new NotFoundException('Patient profile not found.');
    }

    return patient;
  }

  //Return a profile only if it belongs to the authenticated user.
   
  async findOne(id: string, userId: string) {
    const patient = await this.prisma.patientProfile.findFirst({
      where: {
        id,
        userId,
      },
      select: patientSelect,
    });

    if (!patient) {
      throw new NotFoundException('Patient profile not found.');
    }

    return patient;
  }
}
