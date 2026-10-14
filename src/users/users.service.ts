
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { UpdateUserDto } from './dto/update_user.dto';
import { PrismaService } from '../prisma/prisma.service';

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
  constructor(private readonly prisma: PrismaService) {}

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
