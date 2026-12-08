
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import {
  InventoryTransactionType,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

import { AddStockDto } from './dto/add-stock.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { RecordStockReturnDto } from './dto/record-stock-return.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  // Resolve the pharmacy belonging to the authenticated admin.
  async getUserPharmacy(userId: string) {
    const pharmacy = await this.prisma.pharmacy.findFirst({
      where: {
        adminId: userId,
      },
      select: {
        id: true,
      },
    });

    if (!pharmacy) {
      throw new NotFoundException(
        'No pharmacy is associated with this account',
      );
    }

    return pharmacy;
  }

  // ADD STOCK
  async addStock(
    pharmacyId: string,
    performedBy: string,
    dto: AddStockDto,
  ) {
    const medicine = await this.prisma.medicine.findUnique({
      where: { id: dto.medicineId },
    });

    if (!medicine) {
      throw new NotFoundException('Medicine not found');
    }

    if (!medicine.isActive) {
      throw new BadRequestException('Medicine is inactive');
    }

    const expiryDate = dto.expiryDate
      ? new Date(dto.expiryDate)
      : null;

    if (expiryDate && Number.isNaN(expiryDate.getTime())) {
      throw new BadRequestException('Invalid expiry date');
    }

    if (expiryDate && expiryDate <= new Date()) {
      throw new BadRequestException(
        'Expiry date must be in the future',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existingStock = await tx.pharmacyMedicine.findFirst({
        where: {
          pharmacyId,
          medicineId: dto.medicineId,
          batchNumber: dto.batchNumber ?? null,
        },
      });

      if (existingStock) {
        const previousQuantity = existingStock.quantity;
        const newQuantity = previousQuantity + dto.quantity;

        // Compare the old quantity to prevent overwriting
        // a concurrent stock update.
        const result = await tx.pharmacyMedicine.updateMany({
          where: {
            id: existingStock.id,
            pharmacyId,
            quantity: previousQuantity,
          },
          data: {
            quantity: newQuantity,
            sellingPrice: new Prisma.Decimal(
              dto.sellingPrice,
            ),
            expiryDate: expiryDate ?? existingStock.expiryDate,
            minimumStock:
              dto.minimumStock ?? existingStock.minimumStock,
            isAvailable: newQuantity > 0,
          },
        });

        if (result.count !== 1) {
          throw new ConflictException(
            'Stock changed during this operation. Please retry.',
          );
        }

        await tx.inventoryTransaction.create({
          data: {
            pharmacyMedicineId: existingStock.id,
            type: InventoryTransactionType.STOCK_RECEIVED,
            quantity: dto.quantity,
            previousQuantity,
            newQuantity,
            reason: 'Additional stock received',
            performedBy,
          },
        });

        return tx.pharmacyMedicine.findUnique({
          where: { id: existingStock.id },
          include: { medicine: true },
        });
      }

      const stock = await tx.pharmacyMedicine.create({
        data: {
          pharmacyId,
          medicineId: dto.medicineId,
          batchNumber: dto.batchNumber ?? null,
          quantity: dto.quantity,
          sellingPrice: new Prisma.Decimal(dto.sellingPrice),
          expiryDate,
          minimumStock: dto.minimumStock ?? 5,
          isAvailable: true,
        },
      });

      await tx.inventoryTransaction.create({
        data: {
          pharmacyMedicineId: stock.id,
          type: InventoryTransactionType.STOCK_RECEIVED,
          quantity: dto.quantity,
          previousQuantity: 0,
          newQuantity: dto.quantity,
          reason: 'Initial stock received',
          performedBy,
        },
      });

      return tx.pharmacyMedicine.findUnique({
        where: { id: stock.id },
        include: { medicine: true },
      });
    });
  }

  // ADJUST STOCK
  async adjustStock(
    pharmacyId: string,
    performedBy: string,
    stockId: string,
    dto: AdjustStockDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const stock = await tx.pharmacyMedicine.findFirst({
        where: {
          id: stockId,
          pharmacyId,
        },
      });

      if (!stock) {
        throw new NotFoundException('Stock not found');
      }

      const previousQuantity = stock.quantity;
      const newQuantity = dto.newQuantity;

      if (previousQuantity === newQuantity) {
        throw new BadRequestException(
          'New quantity is the same as current quantity',
        );
      }

      const result = await tx.pharmacyMedicine.updateMany({
        where: {
          id: stockId,
          pharmacyId,
          quantity: previousQuantity,
        },
        data: {
          quantity: newQuantity,
          isAvailable: newQuantity > 0,
        },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Stock changed during this operation. Please retry.',
        );
      }

      await tx.inventoryTransaction.create({
        data: {
          pharmacyMedicineId: stockId,
          type: InventoryTransactionType.STOCK_ADJUSTED,
          quantity: Math.abs(newQuantity - previousQuantity),
          previousQuantity,
          newQuantity,
          reason: dto.reason,
          performedBy,
        },
      });

      return tx.pharmacyMedicine.findUnique({
        where: { id: stockId },
        include: { medicine: true },
      });
    });
  }

  // RECORD STOCK RETURN
  async recordStockReturn(
    pharmacyId: string,
    performedBy: string,
    stockId: string,
    dto: RecordStockReturnDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const stock = await tx.pharmacyMedicine.findFirst({
        where: {
          id: stockId,
          pharmacyId,
        },
      });

      if (!stock) {
        throw new NotFoundException('Stock not found');
      }

      const previousQuantity = stock.quantity;

      // Only add returned medicine to sellable stock
      // if it passes inspection.
      const newQuantity = dto.restock
        ? previousQuantity + dto.quantity
        : previousQuantity;

      if (dto.restock) {
        const result = await tx.pharmacyMedicine.updateMany({
          where: {
            id: stockId,
            pharmacyId,
            quantity: previousQuantity,
          },
          data: {
            quantity: newQuantity,
            isAvailable: newQuantity > 0,
          },
        });

        if (result.count !== 1) {
          throw new ConflictException(
            'Stock changed during this operation. Please retry.',
          );
        }
      }

      await tx.inventoryTransaction.create({
        data: {
          pharmacyMedicineId: stockId,
          type: InventoryTransactionType.STOCK_RETURNED,
          quantity: dto.quantity,
          previousQuantity,
          newQuantity,
          reason: dto.reason,
          performedBy,
        },
      });

      return tx.pharmacyMedicine.findUnique({
        where: { id: stockId },
        include: { medicine: true },
      });
    });
  }

  // GET PHARMACY INVENTORY
  async getInventory(pharmacyId: string) {
    return this.prisma.pharmacyMedicine.findMany({
      where: { pharmacyId },
      include: {
        medicine: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
  }

  // GET STOCK TRANSACTION HISTORY
  async getStockHistory(
    pharmacyId: string,
    stockId: string,
  ) {
    const stock = await this.prisma.pharmacyMedicine.findFirst({
      where: {
        id: stockId,
        pharmacyId,
      },
      select: {
        id: true,
      },
    });

    if (!stock) {
      throw new NotFoundException('Stock not found');
    }

    return this.prisma.inventoryTransaction.findMany({
      where: {
        pharmacyMedicineId: stockId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }
}
