
import {
  Injectable,
  NotFoundException,
  ConflictException,
  Inject,
} from '@nestjs/common';

import { UpdateUserDto } from './dto/update_user.dto';
import { PrismaService } from '../prisma/prisma.service';

import { BETTER_AUTH } from '../auth/auth.module';
import { createAuth } from '../auth/auth';
import { CreatePharmacyAdminDto } from '../pharmacy/dto/create-Pharmacy-admin.dto';
import { UserRole } from '@prisma/client';


function isPrismaError(
  error: unknown,
  code: string,
): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  );
}

@Injectable()
export class UsersService {
constructor(
  private readonly prisma: PrismaService,

  @Inject(BETTER_AUTH)
  private readonly auth: ReturnType<typeof createAuth>,
) {}
  // Get all users (admin access only)
  async findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phoneNumber: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  // Get one user by ID
  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phoneNumber: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }
async createPharmacyAdmin(dto: CreatePharmacyAdminDto) {
  const existingUser = await this.prisma.user.findFirst({
    where: {
      OR: [
        { email: dto.email },
        { phoneNumber: dto.phoneNumber },
      ],
    },
    select: {
      id: true,
    },
  });

  if (existingUser) {
    throw new ConflictException(
      'A user with this email or phone number already exists.',
    );
  }

  // Better Auth creates the account and manages the password.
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

  // Assign the privileged role on the server, not from client input.
  const user = await this.prisma.user.update({
    where: {
      id: result.user.id,
    },
    data: {
      role: UserRole.PHARMACY_ADMIN,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phoneNumber: true,
      role: true,
      emailVerified: true,
      isActive: true,
      createdAt: true,
    },
  });

  return {
    message:
      'Pharmacy Admin account created. Verify the email before signing in.',
    user,
  };
}
  // Update user profile
  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);

    const { firstName, lastName, phoneNumber } = dto;

    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          ...(firstName !== undefined && { firstName }),
          ...(lastName !== undefined && { lastName }),
          ...(phoneNumber !== undefined && { phoneNumber }),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error: unknown) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'Phone number is already in use',
        );
      }

      if (isPrismaError(error, 'P2025')) {
        throw new NotFoundException('User not found');
      }

      throw error;
    }
  }
}
