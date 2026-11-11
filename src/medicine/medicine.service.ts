
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { AddPharmacyStockDto } from './dto/add-pharmacy-stock.dto';
import { PharmacyStatus } from '@prisma/client';

interface MedicineActor {
  id: string;
  role: string;
}

@Injectable()
export class MedicineService {
  constructor(private readonly prisma: PrismaService) {}

  // Find an active medicine using its barcode or QR code.
  async lookupByBarcode(code: string) {
    const normalizedCode = code?.trim();

    if (!normalizedCode) {
      throw new BadRequestException(
        'Barcode or QR code is required.',
      );
    }

    const medicine = await this.prisma.medicine.findFirst({
      where: {
        isActive: true,
        OR: [
          { barcode: normalizedCode },
          { qrCode: normalizedCode },
        ],
      },
    });

    if (!medicine) {
      throw new NotFoundException('Medicine not found.');
    }

    return medicine;
  }

  // Check whether the user can manage this pharmacy's stock.
  private async ensureCanManageStock(
    pharmacyId: string,
    actor: MedicineActor,
  ) {
    if (
      !['PHARMACY_ADMIN', 'PHARMACIST'].includes(actor.role)
    ) {
      throw new ForbiddenException(
        'Only pharmacy admins and pharmacists can manage stock.',
      );
    }

    const pharmacy = await this.prisma.pharmacy.findUnique({
      where: { id: pharmacyId },
      include: {
        pharmacists: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (!pharmacy) {
      throw new NotFoundException('Pharmacy not found.');
    }

    const isOwner =
      actor.role === 'PHARMACY_ADMIN' &&
      pharmacy.adminId === actor.id;

    const isAssignedPharmacist =
      actor.role === 'PHARMACIST' &&
      pharmacy.pharmacists.some(
        (pharmacist) => pharmacist.userId === actor.id,
      );

    if (!isOwner && !isAssignedPharmacist) {
      throw new ForbiddenException(
        'You cannot manage stock for this pharmacy.',
      );
    }

    if (
      pharmacy.status !== PharmacyStatus.APPROVED &&
      pharmacy.status !== PharmacyStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'Pharmacy must be approved or active to manage stock.',
      );
    }

    return pharmacy;
  }

  // Add medicine to a pharmacy's stock.
  async addPharmacyStock(
    pharmacyId: string,
    dto: AddPharmacyStockDto,
    actor: MedicineActor,
  ) {
    await this.ensureCanManageStock(pharmacyId, actor);

    const medicine = await this.prisma.medicine.findUnique({
      where: {
        id: dto.medicineId,
      },
    });

    if (!medicine || !medicine.isActive) {
      throw new NotFoundException(
        'Active medicine not found.',
      );
    }

    const batchNumber = dto.batchNumber?.trim() || null;

    // Find existing stock with the same pharmacy,
    // medicine, and batch number (including null).
    const existingStock =
      await this.prisma.pharmacyMedicine.findFirst({
        where: {
          pharmacyId,
          medicineId: dto.medicineId,
          batchNumber,
        },
      });

    // If the same batch already exists, increase quantity.
    if (existingStock) {
      return this.prisma.pharmacyMedicine.update({
        where: {
          id: existingStock.id,
        },
        data: {
          quantity: {
            increment: dto.quantity,
          },
          sellingPrice: dto.sellingPrice,
          expiryDate: dto.expiryDate
            ? new Date(dto.expiryDate)
            : existingStock.expiryDate,
        },
        include: {
          medicine: true,
        },
      });
    }

    // Otherwise, create a new stock record.
    return this.prisma.pharmacyMedicine.create({
      data: {
        pharmacyId,
        medicineId: dto.medicineId,
        quantity: dto.quantity,
        sellingPrice: dto.sellingPrice,
        expiryDate: dto.expiryDate
          ? new Date(dto.expiryDate)
          : null,
        batchNumber,
      },
      include: {
        medicine: true,
      },
    });
  }

  // Get all stock belonging to a pharmacy.
  async getPharmacyStock(
    pharmacyId: string,
    actor: MedicineActor,
  ) {
    await this.ensureCanManageStock(pharmacyId, actor);

    return this.prisma.pharmacyMedicine.findMany({
      where: {
        pharmacyId,
      },
      include: {
        medicine: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }
}
