
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  PrescriptionRequestStatus,
  PrescriptionRequestType,
  PrescriptionStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrescriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  // ------------------------------------------
  // FIND PATIENT PROFILE
  // ------------------------------------------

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

  // ------------------------------------------
  // PHARMACY ADDRESS
  // ------------------------------------------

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

  // ------------------------------------------
  // DISTANCE CALCULATION
  // ------------------------------------------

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

  // ------------------------------------------
  // FIND NEARBY PHARMACIES
  // ------------------------------------------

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
        'Invalid geographical coordinates',
      );
    }

    if (
      !Number.isFinite(radius) ||
      radius <= 0 ||
      radius > 100
    ) {
      throw new BadRequestException(
        'Radius must be greater than 0 and at most 100 kilometers',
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

  // ------------------------------------------
  // UPLOAD PRESCRIPTION
  // ------------------------------------------

  async createPrescription(data: {
    userId: string;
    buffer: Buffer;
    filename: string;
    mimetype: string;
    notes?: string;
  }) {
    const patient = await this.getPatientProfile(data.userId);

    if (!data.buffer?.length) {
      throw new BadRequestException('Prescription file is empty');
    }

    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];

    if (!allowedMimeTypes.includes(data.mimetype)) {
      throw new BadRequestException(
        'Only JPEG, PNG, WEBP, and PDF files are allowed',
      );
    }

    const fileUrl = `data:${data.mimetype};base64,${data.buffer.toString('base64')}`;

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

  // ------------------------------------------
  // CREATE PHARMACY REQUEST
  // ------------------------------------------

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
      throw new NotFoundException('Prescription not found');
    }

    if (
      prescription.status === PrescriptionStatus.CANCELLED ||
      prescription.status === PrescriptionStatus.COMPLETED
    ) {
      throw new BadRequestException(
        'This prescription cannot be used to create a request',
      );
    }

    if (
      data.requestType === PrescriptionRequestType.DELIVERY &&
      !data.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address is required for delivery requests',
      );
    }

    if (
      data.requestType === PrescriptionRequestType.PICKUP &&
      data.deliveryAddress?.trim()
    ) {
      throw new BadRequestException(
        'Delivery address should not be provided for pickup',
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
      select: {
        id: true,
      },
    });

    if (!pharmacy) {
      throw new NotFoundException(
        'Eligible pharmacy not found, or delivery is unavailable',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Prevent submitting the same prescription to another pharmacy
      // while an existing request is still active.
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
          'This prescription already has an active pharmacy request',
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

  // ------------------------------------------
  // PATIENT PRESCRIPTION HISTORY
  // ------------------------------------------

  async findMyPrescriptions(userId: string) {
    const patient = await this.getPatientProfile(userId);

    return this.prisma.prescription.findMany({
      where: {
        patientId: patient.id,
      },
      include: {
        requests: {
          include: {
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

  // ------------------------------------------
  // VIEW ONE PRESCRIPTION
  // ------------------------------------------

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
      throw new NotFoundException('Prescription not found');
    }

    return prescription;
  }

  // ------------------------------------------
  // PHARMACY INCOMING REQUESTS
  // ------------------------------------------

  async findPharmacyRequests(pharmacyId: string) {
    if (!pharmacyId) {
      throw new BadRequestException(
        'Pharmacy ID is required',
      );
    }

    return this.prisma.prescriptionRequest.findMany({
      where: {
        pharmacyId,
      },
      include: {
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

  // ------------------------------------------
  // UPDATE REQUEST STATUS
  // ------------------------------------------

  async updateRequestStatus(
    requestId: string,
    pharmacyId: string,
    data: {
      status: PrescriptionRequestStatus;
      pharmacyNote?: string;
    },
  ) {
    const request = await this.prisma.prescriptionRequest.findFirst({
      where: {
        id: requestId,
        pharmacyId,
      },
    });

    if (!request) {
      throw new NotFoundException(
        'Prescription request not found',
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
      PROCESSING: [
        PrescriptionRequestStatus.READY,
        PrescriptionRequestStatus.REJECTED,
      ],
      READY: [
        PrescriptionRequestStatus.COMPLETED,
      ],
      COMPLETED: [],
      REJECTED: [],
      CANCELLED: [],
    };

    if (
      !allowedTransitions[request.status].includes(data.status)
    ) {
      throw new BadRequestException(
        `Cannot transition from ${request.status} to ${data.status}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedRequest =
        await tx.prescriptionRequest.update({
          where: {
            id: requestId,
          },
          data: {
            status: data.status,
            pharmacyNote: data.pharmacyNote?.trim() || null,
          },
        });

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

      return updatedRequest;
    });
  }
}
