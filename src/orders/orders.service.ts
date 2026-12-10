
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma, OrderStatus } from '@prisma/client';
import { randomUUID } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

@Injectable()
export class OrderService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ==========================================
  // PATIENT ORDER CREATION
  // ==========================================

  async createOrder(userId: string, dto: CreateOrderDto) {
    // 1. Validate order items
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException(
        'An order must contain at least one medicine.',
      );
    }

    // 2. Find patient profile
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patient) {
      throw new NotFoundException(
        'Patient profile not found.',
      );
    }

    // 3. Validate selected pharmacy
    const pharmacy = await this.prisma.pharmacy.findUnique({
      where: { id: dto.pharmacyId },
    });

    if (!pharmacy) {
      throw new NotFoundException('Pharmacy not found.');
    }

    if (!['APPROVED', 'ACTIVE'].includes(pharmacy.status)) {
      throw new BadRequestException(
        'This pharmacy is not currently accepting orders.',
      );
    }

    // 4. Validate delivery information
    if (
      dto.orderType === 'DELIVERY' &&
      !dto.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address is required for delivery orders.',
      );
    }

    // 5. Prevent duplicate stock IDs
    const stockIds = dto.items.map(
      (item) => item.pharmacyMedicineId,
    );

    if (new Set(stockIds).size !== stockIds.length) {
      throw new BadRequestException(
        'Duplicate medicines are not allowed. Combine their quantities.',
      );
    }

    // 6. Validate quantities
    for (const item of dto.items) {
      if (
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        throw new BadRequestException(
          'Medicine quantities must be positive integers.',
        );
      }
    }

    // 7. Retrieve pharmacy stock records
    const stocks = await this.prisma.pharmacyMedicine.findMany({
      where: {
        id: { in: stockIds },
        pharmacyId: pharmacy.id,
        isAvailable: true,
        medicine: {
          isActive: true,
        },
      },
      include: {
        medicine: true,
      },
    });

    if (stocks.length !== stockIds.length) {
      throw new BadRequestException(
        'One or more medicines are unavailable in this pharmacy.',
      );
    }

    // 8. Validate stock and calculate prices
    const stockMap = new Map(
      stocks.map((stock) => [stock.id, stock]),
    );

    let subtotal = new Prisma.Decimal(0);

    const orderItems = dto.items.map((item) => {
      const stock = stockMap.get(
        item.pharmacyMedicineId,
      )!;

      if (stock.quantity < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for ${stock.medicine.name}. Available: ${stock.quantity}.`,
        );
      }

      const unitPrice = new Prisma.Decimal(
        stock.sellingPrice.toString(),
      );

      const totalPrice = unitPrice.mul(item.quantity);

      subtotal = subtotal.add(totalPrice);

      return {
        pharmacyMedicineId: stock.id,
        medicineName: stock.medicine.name,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
      };
    });

    // 9. Calculate delivery fee
    // Replace with your actual delivery-fee business rules.
    const deliveryFee = new Prisma.Decimal(0);

    const totalAmount = subtotal.add(deliveryFee);

    // 10. Create order and order items atomically
    return this.prisma.$transaction(
      async (tx) => {
        return tx.order.create({
          data: {
            orderNumber: `ORD-${randomUUID()}`,
            patientId: patient.id,
            pharmacyId: pharmacy.id,
            orderType: dto.orderType,
            status: OrderStatus.PENDING,
            deliveryAddress:
              dto.orderType === 'DELIVERY'
                ? dto.deliveryAddress?.trim()
                : null,
            patientNote: dto.patientNote?.trim() || null,
            subtotal,
            deliveryFee,
            totalAmount,
            items: {
              create: orderItems,
            },
          },
          include: {
            items: true,
            pharmacy: true,
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 15000,
      },
    );
  }

  // ==========================================
  // PATIENT ORDER QUERIES
  // ==========================================

  // Patient views their own orders
  async getMyOrders(userId: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patient) {
      throw new NotFoundException(
        'Patient profile not found.',
      );
    }

    return this.prisma.order.findMany({
      where: {
        patientId: patient.id,
      },
      include: {
        items: true,
        pharmacy: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // Patient views one of their own orders
  async getMyOrder(userId: string, orderId: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patient) {
      throw new NotFoundException(
        'Patient profile not found.',
      );
    }

    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        patientId: patient.id,
      },
      include: {
        items: true,
        pharmacy: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return order;
  }

  // ==========================================
  // RESOLVE PHARMACY FOR AUTHENTICATED USER
  // ==========================================

  async getUserPharmacyId(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        managedPharmacy: {
          select: {
            id: true,
          },
        },
        pharmacistProfile: {
          select: {
            pharmacyId: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    // Pharmacy admin
    if (user.role === 'PHARMACY_ADMIN') {
      if (!user.managedPharmacy) {
        throw new BadRequestException(
          'No pharmacy is associated with this admin account.',
        );
      }

      return user.managedPharmacy.id;
    }

    // Pharmacist
    if (user.role === 'PHARMACIST') {
      if (!user.pharmacistProfile) {
        throw new BadRequestException(
          'No pharmacy is associated with this pharmacist account.',
        );
      }

      return user.pharmacistProfile.pharmacyId;
    }

    throw new BadRequestException(
      'You are not authorized to access pharmacy orders.',
    );
  }

  // ==========================================
  // PHARMACY ORDER MANAGEMENT
  // ==========================================

  // Pharmacy staff views all orders belonging to their pharmacy
  async getPharmacyOrders(userId: string) {
    const pharmacyId = await this.getUserPharmacyId(userId);

    return this.prisma.order.findMany({
      where: {
        pharmacyId,
      },
      include: {
        items: true,
        pharmacy: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // Pharmacy staff views one order belonging to their pharmacy
  async getPharmacyOrder(userId: string, orderId: string) {
    const pharmacyId = await this.getUserPharmacyId(userId);

    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        pharmacyId,
      },
      include: {
        items: true,
        pharmacy: true,
      },
    });

    if (!order) {
      throw new NotFoundException(
        'Order not found in your pharmacy.',
      );
    }

    return order;
  }
}
