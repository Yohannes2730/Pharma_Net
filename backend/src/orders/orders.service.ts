
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import {
  InventoryTransactionType,
  OrderSource,
  OrderStatus,
  OrderType,
  PrescriptionRequestStatus,
  PrescriptionStatus,
  Prisma,
} from '@prisma/client';

import { randomUUID } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';

@Injectable()
export class OrderService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // NORMAL PATIENT ORDER CREATION
  // ==========================================

  async createOrder(userId: string, dto: CreateOrderDto) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException(
        'An order must contain at least one medicine.',
      );
    }

    if (
      dto.orderType === OrderType.DELIVERY &&
      !dto.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address is required for delivery orders.',
      );
    }

    if (
      dto.orderType === OrderType.PICKUP &&
      dto.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address should not be provided for pickup orders.',
      );
    }

    const stockIds = dto.items.map(
      (item) => item.pharmacyMedicineId,
    );

    if (new Set(stockIds).size !== stockIds.length) {
      throw new BadRequestException(
        'Duplicate medicines are not allowed. Combine their quantities.',
      );
    }

    for (const item of dto.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new BadRequestException(
          'Medicine quantities must be positive integers.',
        );
      }
    }

    return this.prisma.$transaction(
      async (tx) => {
        const patient = await tx.patientProfile.findUnique({
          where: { userId },
          select: { id: true },
        });

        if (!patient) {
          throw new NotFoundException(
            'Patient profile not found.',
          );
        }

        const pharmacy = await tx.pharmacy.findUnique({
          where: { id: dto.pharmacyId },
          select: {
            id: true,
            status: true,
          },
        });

        if (!pharmacy) {
          throw new NotFoundException('Pharmacy not found.');
        }

        if (!['APPROVED', 'ACTIVE'].includes(pharmacy.status)) {
          throw new BadRequestException(
            'This pharmacy is not currently accepting orders.',
          );
        }

        const stocks = await tx.pharmacyMedicine.findMany({
          where: {
            id: { in: stockIds },
            pharmacyId: pharmacy.id,
            isAvailable: true,
            medicine: {
              isActive: true,
              requiresPrescription: false,
            },
          },
          include: {
            medicine: true,
          },
        });

        if (stocks.length !== stockIds.length) {
          throw new BadRequestException(
            'One or more medicines are unavailable or require a prescription.',
          );
        }

        const stockMap = new Map(
          stocks.map((stock) => [stock.id, stock]),
        );

        const now = new Date();
        let subtotal = new Prisma.Decimal(0);

        const orderItems = dto.items.map((item) => {
          const stock = stockMap.get(
            item.pharmacyMedicineId,
          )!;

          if (stock.expiryDate && stock.expiryDate <= now) {
            throw new BadRequestException(
              `${stock.medicine.name} is expired and cannot be ordered.`,
            );
          }

          if (stock.quantity < item.quantity) {
            throw new ConflictException(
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

        const deliveryFee = new Prisma.Decimal(0);
        const totalAmount = subtotal.add(deliveryFee);

        const order = await tx.order.create({
          data: {
            orderNumber: `ORD-${randomUUID()}`,
            patientId: patient.id,
            pharmacyId: pharmacy.id,
            orderType: dto.orderType,
            status: OrderStatus.PENDING,
            source: OrderSource.NORMAL,

            deliveryAddress:
              dto.orderType === OrderType.DELIVERY
                ? dto.deliveryAddress!.trim()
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

        // Deduct stock safely and record inventory transactions.
        for (const item of dto.items) {
          const stock = stockMap.get(
            item.pharmacyMedicineId,
          )!;

          const newQuantity = stock.quantity - item.quantity;

          const result = await tx.pharmacyMedicine.updateMany({
            where: {
              id: stock.id,
              pharmacyId: pharmacy.id,
              quantity: stock.quantity,
              isAvailable: true,
            },
            data: {
              quantity: newQuantity,
              isAvailable: newQuantity > 0,
            },
          });

          if (result.count !== 1) {
            throw new ConflictException(
              `Stock for ${stock.medicine.name} changed. Please try again.`,
            );
          }

          await tx.inventoryTransaction.create({
            data: {
              pharmacyMedicineId: stock.id,
              type: InventoryTransactionType.STOCK_SOLD,
              quantity: item.quantity,
              previousQuantity: stock.quantity,
              newQuantity,
              reason: `Normal order ${order.orderNumber}`,
              performedBy: userId,
            },
          });
        }

        return order;
      },
      {
        maxWait: 10000,
        timeout: 15000,
      },
    );
  }

  // ==========================================
  // PRESCRIPTION ORDER CREATION
  // Called by PrescriptionsService only
  // ==========================================

  async createPrescriptionOrder(
    tx: Prisma.TransactionClient,
    data: {
      patientId: string;
      pharmacyId: string;
      prescriptionRequestId: string;
      authorizedByUserId: string;
      orderType: OrderType;
      deliveryAddress?: string | null;
      patientNote?: string | null;
      items: {
        pharmacyMedicineId: string;
        medicineName: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
        totalPrice: Prisma.Decimal;
      }[];
      subtotal: Prisma.Decimal;
      deliveryFee: Prisma.Decimal;
    },
  ) {
    if (data.items.length === 0) {
      throw new BadRequestException(
        'A prescription order must contain at least one medicine.',
      );
    }

    if (
      data.orderType === OrderType.DELIVERY &&
      !data.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address is required.',
      );
    }

    const totalAmount = data.subtotal.add(data.deliveryFee);

    return tx.order.create({
      data: {
        orderNumber: `ORD-${randomUUID()}`,
        patientId: data.patientId,
        pharmacyId: data.pharmacyId,

        orderType: data.orderType,

        // The patient already confirmed the pharmacist's offer.
        status: OrderStatus.CONFIRMED,

        source: OrderSource.PRESCRIPTION,

        prescriptionRequestId: data.prescriptionRequestId,
        authorizedByUserId: data.authorizedByUserId,

        deliveryAddress:
          data.orderType === OrderType.DELIVERY
            ? data.deliveryAddress!.trim()
            : null,

        patientNote: data.patientNote?.trim() || null,

        subtotal: data.subtotal,
        deliveryFee: data.deliveryFee,
        totalAmount,

        items: {
          create: data.items.map((item) => ({
            pharmacyMedicineId: item.pharmacyMedicineId,
            medicineName: item.medicineName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
          })),
        },
      },
      include: {
        items: true,
        pharmacy: true,
      },
    });
  }

  // ==========================================
  // PATIENT ORDER QUERIES
  // ==========================================

  async getMyOrders(userId: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
      select: { id: true },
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

  async getMyOrder(userId: string, orderId: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
      select: { id: true },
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
          select: { id: true },
        },
        pharmacistProfile: {
          select: { pharmacyId: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (user.role === 'PHARMACY_ADMIN') {
      if (!user.managedPharmacy) {
        throw new BadRequestException(
          'No pharmacy is associated with this admin account.',
        );
      }

      return user.managedPharmacy.id;
    }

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

  async getPharmacyOrders(userId: string) {
    const pharmacyId = await this.getUserPharmacyId(userId);

    return this.prisma.order.findMany({
      where: { pharmacyId },
      include: {
        items: true,
        pharmacy: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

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

  // ==========================================
  // UPDATE ORDER STATUS
  // Pharmacy admin or pharmacist
  // ==========================================

  async updateOrderStatus(
    userId: string,
    orderId: string,
    dto: UpdateOrderStatusDto,
  ) {
    const pharmacyId = await this.getUserPharmacyId(userId);

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          id: orderId,
          pharmacyId,
        },
        include: {
          prescriptionRequest: true,
        },
      });

      if (!order) {
        throw new NotFoundException('Order not found.');
      }

      // Determine valid transitions.
      const allowedTransitions: Record<
        OrderStatus,
        OrderStatus[]
      > = {
        PENDING: [
          OrderStatus.CONFIRMED,
          OrderStatus.REJECTED,
        ],

        CONFIRMED: [
          OrderStatus.PROCESSING,
          OrderStatus.REJECTED,
        ],

        PROCESSING:
          order.orderType === OrderType.PICKUP
            ? [OrderStatus.READY_FOR_PICKUP]
            : [OrderStatus.OUT_FOR_DELIVERY],

        READY_FOR_PICKUP: [OrderStatus.COMPLETED],

        OUT_FOR_DELIVERY: [OrderStatus.COMPLETED],

        COMPLETED: [],
        CANCELLED: [],
        REJECTED: [],
      };

      if (
        !allowedTransitions[order.status].includes(dto.status)
      ) {
        throw new BadRequestException(
          `Cannot change order status from ${order.status} to ${dto.status}.`,
        );
      }

      // Prescription orders cannot be rejected after patient confirmation
      // without a separate cancellation/refund workflow.
      if (
        order.source === OrderSource.PRESCRIPTION &&
        dto.status === OrderStatus.REJECTED
      ) {
        throw new BadRequestException(
          'A confirmed prescription order cannot be rejected through this endpoint.',
        );
      }

      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          pharmacyId,
          status: order.status,
        },
        data: {
          status: dto.status,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'Order status changed by another request. Please refresh and try again.',
        );
      }

      // Synchronize prescription records when the formal order is completed.
      if (dto.status === OrderStatus.COMPLETED) {
        if (
          order.source === OrderSource.PRESCRIPTION &&
          order.prescriptionRequest
        ) {
          await tx.prescriptionRequest.update({
            where: {
              id: order.prescriptionRequest.id,
            },
            data: {
              status: PrescriptionRequestStatus.COMPLETED,
              completedAt: new Date(),
            },
          });

          await tx.prescription.update({
            where: {
              id: order.prescriptionRequest.prescriptionId,
            },
            data: {
              status: PrescriptionStatus.COMPLETED,
            },
          });
        }
      }

      return tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          pharmacy: true,
          prescriptionRequest: true,
        },
      });
    });
  }
}
