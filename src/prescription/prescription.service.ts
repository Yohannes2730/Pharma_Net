
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

import {
  InventoryTransactionType,
  OrderType,
  Prisma,
  PrescriptionRequestStatus,
  PrescriptionRequestType,
  PrescriptionStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { OrderService } from '../orders/orders.service';

@Injectable()
export class PrescriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderService: OrderService,
  ) {}

  // ==========================================
  // FIND PATIENT PROFILE
  // ==========================================

  private async getPatientProfile(userId: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!patient) {
      throw new NotFoundException(
        'Patient profile not found. Please complete your patient registration first.',
      );
    }

    return patient;
  }

  // ==========================================
  // PHARMACY ADDRESS
  // ==========================================

  private formatPharmacyAddress(pharmacy: {
    region: string;
    cityZone: string;
    subCity: string;
    woreda: string;
    streetAddress: string;
    landmark: string;
  }) {
    return [
      pharmacy.region,
      pharmacy.cityZone,
      pharmacy.subCity,
      pharmacy.woreda,
      pharmacy.streetAddress,
      pharmacy.landmark,
    ]
      .filter(Boolean)
      .join(', ');
  }

  // ==========================================
  // DISTANCE CALCULATION
  // ==========================================

  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const earthRadius = 6371;

    const toRadians = (degrees: number) =>
      (degrees * Math.PI) / 180;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    const c =
      2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadius * c;
  }

  // ==========================================
  // FIND NEARBY PHARMACIES
  // ==========================================

  async findNearbyPharmacies(
    latitude: number,
    longitude: number,
    radius = 10,
  ) {
    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new BadRequestException(
        'Invalid geographical coordinates.',
      );
    }

    if (
      !Number.isFinite(radius) ||
      radius <= 0 ||
      radius > 100
    ) {
      throw new BadRequestException(
        'Radius must be greater than 0 and at most 100 kilometers.',
      );
    }

    const pharmacies = await this.prisma.pharmacy.findMany({
      where: {
        status: {
          in: ['APPROVED', 'ACTIVE'],
        },
        latitude: { not: null },
        longitude: { not: null },
      },
      select: {
        id: true,
        email: true,
        region: true,
        cityZone: true,
        subCity: true,
        woreda: true,
        streetAddress: true,
        landmark: true,
        latitude: true,
        longitude: true,
        deliveryAvailable: true,
        pharmacyType: true,
      },
    });

    const nearbyPharmacies = pharmacies
      .map((pharmacy) => {
        const distance = this.calculateDistance(
          latitude,
          longitude,
          pharmacy.latitude!,
          pharmacy.longitude!,
        );

        return {
          id: pharmacy.id,
          email: pharmacy.email,
          address: this.formatPharmacyAddress(pharmacy),
          latitude: pharmacy.latitude,
          longitude: pharmacy.longitude,
          deliveryAvailable: pharmacy.deliveryAvailable,
          pharmacyType: pharmacy.pharmacyType,
          distanceKm: Number(distance.toFixed(2)),
        };
      })
      .filter((pharmacy) => pharmacy.distanceKm <= radius)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return {
      radiusKm: radius,
      count: nearbyPharmacies.length,
      pharmacies: nearbyPharmacies,
    };
  }

  // ==========================================
  // UPLOAD PRESCRIPTION
  // ==========================================

  async createPrescription(data: {
    userId: string;
    buffer: Buffer;
    filename: string;
    mimetype: string;
    notes?: string;
  }) {
    const patient = await this.getPatientProfile(data.userId);

    if (!data.buffer?.length) {
      throw new BadRequestException(
        'Prescription file is empty.',
      );
    }

    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];

    if (!allowedMimeTypes.includes(data.mimetype)) {
      throw new BadRequestException(
        'Only JPEG, PNG, WEBP, and PDF files are allowed.',
      );
    }

    const fileUrl =
      `data:${data.mimetype};base64,` +
      data.buffer.toString('base64');

    return this.prisma.prescription.create({
      data: {
        patientId: patient.id,
        fileUrl,
        fileName: data.filename,
        fileType: data.mimetype,
        notes: data.notes?.trim() || null,
        status: PrescriptionStatus.UPLOADED,
      },
    });
  }

  // ==========================================
  // CREATE PHARMACY REQUEST
  // ==========================================

  async createRequest(
    prescriptionId: string,
    userId: string,
    data: {
      pharmacyId: string;
      requestType: PrescriptionRequestType;
      deliveryAddress?: string;
      patientNote?: string;
    },
  ) {
    const patient = await this.getPatientProfile(userId);

    const prescription = await this.prisma.prescription.findFirst({
      where: {
        id: prescriptionId,
        patientId: patient.id,
      },
    });

    if (!prescription) {
      throw new NotFoundException(
        'Prescription not found.',
      );
    }

    if (
      prescription.status === PrescriptionStatus.CANCELLED ||
      prescription.status === PrescriptionStatus.COMPLETED
    ) {
      throw new BadRequestException(
        'This prescription cannot be used to create a request.',
      );
    }

    if (
      data.requestType === PrescriptionRequestType.DELIVERY &&
      !data.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address is required for delivery requests.',
      );
    }

    if (
      data.requestType === PrescriptionRequestType.PICKUP &&
      data.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address should not be provided for pickup.',
      );
    }

    const pharmacy = await this.prisma.pharmacy.findFirst({
      where: {
        id: data.pharmacyId,
        status: {
          in: ['APPROVED', 'ACTIVE'],
        },
        ...(data.requestType === PrescriptionRequestType.DELIVERY
          ? { deliveryAvailable: true }
          : {}),
      },
      select: { id: true },
    });

    if (!pharmacy) {
      throw new NotFoundException(
        'Eligible pharmacy not found, or delivery is unavailable.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existingRequest =
        await tx.prescriptionRequest.findFirst({
          where: {
            prescriptionId,
            status: {
              notIn: [
                PrescriptionRequestStatus.REJECTED,
                PrescriptionRequestStatus.CANCELLED,
              ],
            },
          },
        });

      if (existingRequest) {
        throw new ConflictException(
          'This prescription already has an active pharmacy request.',
        );
      }

      const createdRequest =
        await tx.prescriptionRequest.create({
          data: {
            prescriptionId,
            pharmacyId: data.pharmacyId,
            requestType: data.requestType,

            deliveryAddress:
              data.requestType ===
              PrescriptionRequestType.DELIVERY
                ? data.deliveryAddress!.trim()
                : null,

            patientNote: data.patientNote?.trim() || null,
          },
        });

      await tx.prescription.update({
        where: { id: prescriptionId },
        data: {
          status: PrescriptionStatus.PHARMACY_SELECTED,
        },
      });

      return createdRequest;
    });
  }

  // ==========================================
  // PATIENT PRESCRIPTION HISTORY
  // ==========================================

  async findMyPrescriptions(userId: string) {
    const patient = await this.getPatientProfile(userId);

    return this.prisma.prescription.findMany({
      where: {
        patientId: patient.id,
      },
      include: {
        requests: {
          include: {
            items: true,
            order: true,
            pharmacy: {
              select: {
                id: true,
                email: true,
                region: true,
                cityZone: true,
                subCity: true,
                woreda: true,
                streetAddress: true,
                landmark: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // ==========================================
  // VIEW ONE PRESCRIPTION
  // ==========================================

  async findOne(
    prescriptionId: string,
    userId: string,
  ) {
    const patient = await this.getPatientProfile(userId);

    const prescription = await this.prisma.prescription.findFirst({
      where: {
        id: prescriptionId,
        patientId: patient.id,
      },
      include: {
        requests: {
          include: {
            items: true,
            order: true,
            pharmacy: {
              select: {
                id: true,
                email: true,
                region: true,
                cityZone: true,
                subCity: true,
                woreda: true,
                streetAddress: true,
                landmark: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!prescription) {
      throw new NotFoundException(
        'Prescription not found.',
      );
    }

    return prescription;
  }

  // ==========================================
  // PHARMACIST AUTHORIZATION
  // ==========================================

  private async getPharmacistPharmacyId(
    userId: string,
  ): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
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

    if (user.role !== 'PHARMACIST') {
      throw new ForbiddenException(
        'Only authorized pharmacists can manage prescription requests.',
      );
    }

    if (!user.pharmacistProfile) {
      throw new ForbiddenException(
        'No pharmacy is associated with this pharmacist account.',
      );
    }

    return user.pharmacistProfile.pharmacyId;
  }

  // ==========================================
  // PHARMACY INCOMING REQUESTS
  // PHARMACIST ONLY
  // ==========================================

  async findPharmacyRequests(userId: string) {
    const pharmacyId =
      await this.getPharmacistPharmacyId(userId);

    return this.prisma.prescriptionRequest.findMany({
      where: {
        pharmacyId,
      },
      include: {
        items: true,
        order: true,
        prescription: {
          select: {
            id: true,
            fileUrl: true,
            fileName: true,
            fileType: true,
            notes: true,
            patientId: true,
            createdAt: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // ==========================================
  // PHARMACIST PREPARES MEDICINE OFFER
  // ==========================================

  async prepareOffer(
    requestId: string,
    userId: string,
    items: {
      pharmacyMedicineId: string;
      quantity: number;
    }[],
  ) {
    const pharmacyId =
      await this.getPharmacistPharmacyId(userId);

    if (!items || items.length === 0) {
      throw new BadRequestException(
        'An offer must contain at least one medicine.',
      );
    }

    for (const item of items) {
      if (
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        throw new BadRequestException(
          'Medicine quantities must be positive integers.',
        );
      }
    }

    const stockIds = items.map(
      (item) => item.pharmacyMedicineId,
    );

    if (new Set(stockIds).size !== stockIds.length) {
      throw new BadRequestException(
        'Duplicate medicines are not allowed in an offer.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const request = await tx.prescriptionRequest.findFirst({
        where: {
          id: requestId,
          pharmacyId,
        },
        include: {
          items: true,
        },
      });

      if (!request) {
        throw new NotFoundException(
          'Prescription request not found.',
        );
      }

      if (
        request.status !==
        PrescriptionRequestStatus.PROCESSING
      ) {
        throw new BadRequestException(
          'An offer can only be prepared while the request is processing.',
        );
      }

      if (request.items.length > 0) {
        throw new ConflictException(
          'An offer has already been prepared for this request.',
        );
      }

      const stocks = await tx.pharmacyMedicine.findMany({
        where: {
          id: { in: stockIds },
          pharmacyId,
          isAvailable: true,
          medicine: {
            isActive: true,
            requiresPrescription: true,
          },
        },
        include: {
          medicine: true,
        },
      });

      if (stocks.length !== stockIds.length) {
        throw new BadRequestException(
          'Offers may only contain active prescription-required medicines stocked by your pharmacy.',
        );
      }

      const stockMap = new Map(
        stocks.map((stock) => [stock.id, stock]),
      );

      const now = new Date();

      const preparedItems = items.map((item) => {
        const stock = stockMap.get(
          item.pharmacyMedicineId,
        )!;

        if (
          stock.expiryDate &&
          stock.expiryDate <= now
        ) {
          throw new BadRequestException(
            `${stock.medicine.name} is expired and cannot be offered.`,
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

        return {
          pharmacyMedicineId: stock.id,
          medicineName: stock.medicine.name,
          quantity: item.quantity,
          unitPrice,
          totalPrice: unitPrice.mul(item.quantity),
        };
      });

      // Change status conditionally to prevent duplicate offer preparation.
      const statusUpdate =
        await tx.prescriptionRequest.updateMany({
          where: {
            id: requestId,
            pharmacyId,
            status: PrescriptionRequestStatus.PROCESSING,
          },
          data: {
            status: PrescriptionRequestStatus.READY,
            offerPreparedAt: new Date(),
          },
        });

      if (statusUpdate.count !== 1) {
        throw new ConflictException(
          'The prescription request has already been updated.',
        );
      }

      await tx.prescriptionRequestItem.createMany({
        data: preparedItems.map((item) => ({
          ...item,
          prescriptionRequestId: requestId,
        })),
      });

      return tx.prescriptionRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: {
          items: true,
          pharmacy: true,
        },
      });
    });
  }

  // ==========================================
  // PATIENT CONFIRMS OR DECLINES OFFER
  // ==========================================

  async respondToOffer(
    requestId: string,
    userId: string,
    confirmed: boolean,
  ) {
    const patient = await this.getPatientProfile(userId);

    return this.prisma.$transaction(
      async (tx) => {
        const request =
          await tx.prescriptionRequest.findFirst({
            where: {
              id: requestId,
              prescription: {
                patientId: patient.id,
              },
            },
            include: {
              prescription: {
                select: {
                  patientId: true,
                },
              },
              items: {
                include: {
                  pharmacyMedicine: {
                    include: {
                      medicine: true,
                    },
                  },
                },
              },
            },
          });

        if (!request) {
          throw new NotFoundException(
            'Prescription request not found.',
          );
        }

        if (
          request.status !==
          PrescriptionRequestStatus.READY
        ) {
          throw new BadRequestException(
            'This prescription request has no offer awaiting confirmation.',
          );
        }

        if (!confirmed) {
          const result =
            await tx.prescriptionRequest.updateMany({
              where: {
                id: requestId,
                status: PrescriptionRequestStatus.READY,
              },
              data: {
                status: PrescriptionRequestStatus.CANCELLED,
              },
            });

          if (result.count !== 1) {
            throw new ConflictException(
              'The offer has already been responded to.',
            );
          }

          return tx.prescriptionRequest.findUniqueOrThrow({
            where: { id: requestId },
            include: { items: true },
          });
        }

        if (request.items.length === 0) {
          throw new ConflictException(
            'The pharmacist must prepare an offer before it can be confirmed.',
          );
        }

        if (!request.reviewedByUserId) {
          throw new ConflictException(
            'The pharmacist authorization record is missing.',
          );
        }

        const now = new Date();

        let subtotal = new Prisma.Decimal(0);

        // Validate all items and calculate the offer total.
        for (const item of request.items) {
          const stock = item.pharmacyMedicine;

          if (
            !stock.isAvailable ||
            !stock.medicine.isActive ||
            !stock.medicine.requiresPrescription ||
            (stock.expiryDate && stock.expiryDate <= now) ||
            stock.quantity < item.quantity
          ) {
            throw new ConflictException(
              `${item.medicineName} is no longer available in the offered quantity.`,
            );
          }

          subtotal = subtotal.add(item.totalPrice);
        }

        // Deduct stock and record inventory transactions.
        for (const item of request.items) {
          const stock = item.pharmacyMedicine;

          const newQuantity =
            stock.quantity - item.quantity;

          const result =
            await tx.pharmacyMedicine.updateMany({
              where: {
                id: stock.id,
                pharmacyId: request.pharmacyId,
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
              `Stock for ${item.medicineName} changed while confirming the offer. Please review the offer again.`,
            );
          }

          await tx.inventoryTransaction.create({
            data: {
              pharmacyMedicineId: stock.id,
              type: InventoryTransactionType.STOCK_SOLD,
              quantity: item.quantity,
              previousQuantity: stock.quantity,
              newQuantity,
              reason: `Prescription request ${requestId} confirmed`,
              performedBy: userId,
            },
          });
        }

        // Delivery fee business rule.
        // Replace with your actual delivery fee calculation.
        const deliveryFee = new Prisma.Decimal(0);

        const orderType =
          request.requestType ===
          PrescriptionRequestType.DELIVERY
            ? OrderType.DELIVERY
            : OrderType.PICKUP;

        // Create the formal order through OrderService.
        // It uses the same transaction as stock deduction.
        const order =
          await this.orderService.createPrescriptionOrder(
            tx,
            {
              patientId: request.prescription.patientId,
              pharmacyId: request.pharmacyId,
              prescriptionRequestId: request.id,
              authorizedByUserId:
                request.reviewedByUserId,
              orderType,
              deliveryAddress: request.deliveryAddress,
              patientNote: request.patientNote,
              items: request.items.map((item) => ({
                pharmacyMedicineId:
                  item.pharmacyMedicineId,
                medicineName: item.medicineName,
                quantity: item.quantity,
                unitPrice: new Prisma.Decimal(
                  item.unitPrice.toString(),
                ),
                totalPrice: new Prisma.Decimal(
                  item.totalPrice.toString(),
                ),
              })),
              subtotal,
              deliveryFee,
            },
          );

        // Confirm the prescription request.
        const requestUpdate =
          await tx.prescriptionRequest.updateMany({
            where: {
              id: requestId,
              status: PrescriptionRequestStatus.READY,
            },
            data: {
              status: PrescriptionRequestStatus.CONFIRMED,
              patientConfirmedAt: now,
            },
          });

        if (requestUpdate.count !== 1) {
          throw new ConflictException(
            'The prescription offer has already been confirmed.',
          );
        }

        return tx.prescriptionRequest.findUniqueOrThrow({
          where: { id: requestId },
          include: {
            items: true,
            order: {
              include: {
                items: true,
                pharmacy: true,
              },
            },
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );
  }

  // ==========================================
  // UPDATE PRESCRIPTION REQUEST STATUS
  // PHARMACIST ONLY
  // ==========================================

  async updateRequestStatus(
    requestId: string,
    userId: string,
    data: {
      status: PrescriptionRequestStatus;
      pharmacyNote?: string;
    },
  ) {
    const pharmacyId =
      await this.getPharmacistPharmacyId(userId);

    return this.prisma.$transaction(async (tx) => {
      const request =
        await tx.prescriptionRequest.findFirst({
          where: {
            id: requestId,
            pharmacyId,
          },
        });

      if (!request) {
        throw new NotFoundException(
          'Prescription request not found.',
        );
      }

      const allowedTransitions: Record<
        PrescriptionRequestStatus,
        PrescriptionRequestStatus[]
      > = {
        PENDING: [
          PrescriptionRequestStatus.ACCEPTED,
          PrescriptionRequestStatus.REJECTED,
        ],
        ACCEPTED: [
          PrescriptionRequestStatus.PROCESSING,
          PrescriptionRequestStatus.REJECTED,
        ],
        REJECTED: [],
        PROCESSING: [
          PrescriptionRequestStatus.REJECTED,
        ],
        READY: [],
        CONFIRMED: [
          PrescriptionRequestStatus.COMPLETED,
        ],
        COMPLETED: [],
        CANCELLED: [],
      };

      if (
        !allowedTransitions[request.status].includes(
          data.status,
        )
      ) {
        throw new BadRequestException(
          `Cannot transition from ${request.status} to ${data.status}.`,
        );
      }

      const now = new Date();

      const updateData: Prisma.PrescriptionRequestUpdateManyMutationInput =
        {
          status: data.status,
          pharmacyNote:
            data.pharmacyNote?.trim() || null,
        };

      if (
        data.status === PrescriptionRequestStatus.ACCEPTED ||
        data.status === PrescriptionRequestStatus.REJECTED
      ) {
        updateData.reviewedByUserId = userId;
        updateData.reviewedAt = now;
      }

      if (
        data.status === PrescriptionRequestStatus.ACCEPTED
      ) {
        updateData.acceptedAt = now;
      }

      const updated =
        await tx.prescriptionRequest.updateMany({
          where: {
            id: requestId,
            pharmacyId,
            status: request.status,
          },
          data: updateData,
        });

      if (updated.count !== 1) {
        throw new ConflictException(
          'The prescription request was updated by another user. Refresh and try again.',
        );
      }

      if (
        data.status === PrescriptionRequestStatus.COMPLETED
      ) {
        await tx.prescription.update({
          where: {
            id: request.prescriptionId,
          },
          data: {
            status: PrescriptionStatus.COMPLETED,
          },
        });
      }

      return tx.prescriptionRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: {
          items: true,
          order: true,
        },
      });
    });
  }
}
