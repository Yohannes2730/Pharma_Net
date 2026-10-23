
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, PharmacyStatus } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreatePharmacyDto } from './dto/create-pharmacy.dto';
import { UpdatePharmacyDto } from './dto/update-pharmacy.dto';
import { UpdatePharmacyStatusDto } from './dto/update-pharmacy-status.dto';

type PharmacyActor = {
  id: string;
  role: string;
};

@Injectable()
export class PharmacyService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePharmacyDto, adminId: string) {
    if (!adminId?.trim()) {
      throw new UnauthorizedException(
        'An authenticated pharmacy admin is required.',
      );
    }

    const data: Prisma.PharmacyUncheckedCreateInput = {
      name: dto.name,
      logo: dto.logo,
      licenseNumber: dto.licenseNumber,
      tin: dto.tin,
      email: dto.email,
      phone: dto.phone,
      region: dto.region,
      cityZone: dto.cityZone,
      subCity: dto.subCity,
      woreda: dto.woreda,
      streetAddress: dto.streetAddress,
      landmark: dto.landmark,
      latitude: dto.latitude,
      longitude: dto.longitude,
      openingTime: dto.openingTime,
      closingTime: dto.closingTime,
      daysOfOperation: dto.daysOfOperation,
      pharmacyType: dto.pharmacyType,
      deliveryAvailable: dto.deliveryAvailable ?? false,
      paymentMethods: dto.paymentMethods,
      adminId,
      status: PharmacyStatus.PENDING,
    };

    try {
      return await this.prisma.pharmacy.create({ data });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async findAll(actor: PharmacyActor) {
    this.ensureAuthenticated(actor);

    let where: Prisma.PharmacyWhereInput;

    switch (actor.role) {
      case 'SUPER_ADMIN':
        where = {};
        break;

      case 'PHARMACY_ADMIN':
        where = { adminId: actor.id };
        break;

      case 'PHARMACIST':
        where = {
          pharmacists: {
            some: { userId: actor.id },
          },      
        };
        break;

      case 'PATIENT':
        where = { status: PharmacyStatus.ACTIVE };
        break;

      default:
        throw new ForbiddenException(
          'You are not allowed to view pharmacies.',
        );
    }

    return this.prisma.pharmacy.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        logo: true,
        email: true,
        phone: true,
        region: true,
        cityZone: true,
        subCity: true,
        woreda: true,
        streetAddress: true,
        landmark: true,
        latitude: true,
        longitude: true,
        openingTime: true,
        closingTime: true,
        daysOfOperation: true,
        pharmacyType: true,
        deliveryAvailable: true,
        paymentMethods: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findOne(id: string, actor: PharmacyActor) {
    this.ensureAuthenticated(actor);

    const pharmacy = await this.prisma.pharmacy.findUnique({
      where: { id },
      include: {
        pharmacists: {
          select: {
            id: true,
            userId: true,
            pharmacyId: true,
          },
        },
      },
    });

    if (!pharmacy) {
      throw new NotFoundException('Pharmacy not found.');
    }

    this.ensureCanView(pharmacy, actor);

    if (
      actor.role === 'PATIENT' ||
      actor.role === 'PHARMACIST'
    ) {
      const {
        licenseNumber,
        tin,
        adminId,
        rejectionReason,
        ...publicPharmacy
      } = pharmacy;

      return publicPharmacy;
    }

    return pharmacy;
  }

  async update(
    id: string,
    dto: UpdatePharmacyDto,
    actor: PharmacyActor,
  ) {
    this.ensureAuthenticated(actor);

    const pharmacy = await this.prisma.pharmacy.findUnique({
      where: { id },
      select: { id: true, adminId: true },
    });

    if (!pharmacy) {
      throw new NotFoundException('Pharmacy not found.');
    }

    const isSuperAdmin = actor.role === 'SUPER_ADMIN';
    const isOwner =
      actor.role === 'PHARMACY_ADMIN' &&
      pharmacy.adminId === actor.id;

    if (!isSuperAdmin && !isOwner) {
      throw new ForbiddenException(
        'You may only update a pharmacy you manage.',
      );
    }

    // Only explicitly allowed fields can be updated.
    // Omitted fields remain unchanged.
    const data = Object.fromEntries(
      Object.entries({
        name: dto.name,
        logo: dto.logo,
        licenseNumber: dto.licenseNumber,
        tin: dto.tin,
        email: dto.email,
        phone: dto.phone,
        region: dto.region,
        cityZone: dto.cityZone,
        subCity: dto.subCity,
        woreda: dto.woreda,
        streetAddress: dto.streetAddress,
        landmark: dto.landmark,
        latitude: dto.latitude,
        longitude: dto.longitude,
        openingTime: dto.openingTime,
        closingTime: dto.closingTime,
        daysOfOperation: dto.daysOfOperation,
        pharmacyType: dto.pharmacyType,
        deliveryAvailable: dto.deliveryAvailable,
        paymentMethods: dto.paymentMethods,
      }).filter(([, value]) => value !== undefined),
    ) as Prisma.PharmacyUpdateInput;

    try {
      return await this.prisma.pharmacy.update({
        where: { id },
        data,
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async updateStatus(
    id: string,
    dto: UpdatePharmacyStatusDto,
    actor: PharmacyActor,
  ) {
    this.ensureAuthenticated(actor);

    if (actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only a Super Admin can change pharmacy status.',
      );
    }

    const rejectionReason = dto.rejectionReason?.trim();

    if (
      dto.status === PharmacyStatus.REJECTED &&
      !rejectionReason
    ) {
      throw new BadRequestException(
        'A rejection reason is required.',
      );
    }

    try {
      return await this.prisma.pharmacy.update({
        where: { id },
        data: {
          status: dto.status,
          rejectionReason:
            dto.status === PharmacyStatus.REJECTED
              ? rejectionReason
              : null,
        },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  private ensureAuthenticated(actor: PharmacyActor) {
    if (!actor?.id?.trim() || !actor.role) {
      throw new UnauthorizedException(
        'Authentication is required.',
      );
    }
  }

  private ensureCanView(
    pharmacy: {
      adminId: string;
      status: PharmacyStatus;
      pharmacists: { userId: string }[];
    },
    actor: PharmacyActor,
  ) {
    const allowed =
      actor.role === 'SUPER_ADMIN' ||
      (actor.role === 'PHARMACY_ADMIN' &&
        pharmacy.adminId === actor.id) ||
      (actor.role === 'PHARMACIST' &&
        pharmacy.pharmacists.some(
          (pharmacist) => pharmacist.userId === actor.id,
        )) ||
      (actor.role === 'PATIENT' &&
        pharmacy.status === PharmacyStatus.ACTIVE);

    if (!allowed) {
      throw new ForbiddenException(
        'You are not allowed to access this pharmacy.',
      );
    }
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002':
          throw new ConflictException(
            'A pharmacy with this license number, TIN, email, or admin already exists.',
          );

        case 'P2003':
          throw new BadRequestException(
            'The referenced admin is invalid.',
          );

        case 'P2025':
          throw new NotFoundException('Pharmacy not found.');

        default:
          throw error;
      }
    }

    throw error;
  }
}
