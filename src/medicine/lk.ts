
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  BadGatewayException,
  ConflictException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { Prisma, PharmacyStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddPharmacyStockDto } from './dto/add-pharmacy-stock.dto';
import { RegisterPharmacyMedicineDto } from './dto/register-pharmacy-medicine.dto';

interface MedicineActor {
  id: string;
  role: string;
}

interface MyHealthboxProduct {
  name?: string;
  commercial_name?: string;
  inn?: string;
  composition?: string;
  barcode?: string;
  ean_code?: string;
  pharmaceutical_form?: string;
  mah?: string;
  producer?: string;
  prescription_type?: string;
}

@Injectable()
export class MedicineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  // Register a new medicine and add its initial pharmacy stock.
  async registerPharmacyMedicine(
    pharmacyId: string,
    dto: RegisterPharmacyMedicineDto,
    actor: MedicineActor,
  ) {
    await this.ensureCanManageStock(pharmacyId, actor);

    const barcode = dto.barcode?.trim() || null;
    const qrCode = dto.qrCode?.trim() || null;

    // Prevent duplicate medicine registration.
    if (barcode || qrCode) {
      const existingMedicine = await this.prisma.medicine.findFirst({
        where: {
          OR: [
            ...(barcode ? [{ barcode }] : []),
            ...(qrCode ? [{ qrCode }] : []),
          ],
        },
      });

      if (existingMedicine) {
        throw new ConflictException(
          'A medicine with this barcode or QR code already exists. Use the existing medicine stock endpoint.',
        );
      }
    }

    const batchNumber = dto.batchNumber?.trim() || null;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const medicine = await tx.medicine.create({
          data: {
            name: dto.name.trim(),
            genericName: dto.genericName?.trim() || null,
            brandName: dto.brandName?.trim() || null,
            strength: dto.strength?.trim() || null,
            dosageForm: dto.dosageForm,
            manufacturer: dto.manufacturer?.trim() || null,
            barcode,
            qrCode,
            description: dto.description?.trim() || null,
            requiresPrescription:
              dto.requiresPrescription ?? false,
          },
        });

        const stock = await tx.pharmacyMedicine.create({
          data: {
            pharmacyId,
            medicineId: medicine.id,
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

        return {
          message:
            'Medicine registered and added to pharmacy stock successfully.',
          medicine,
          stock,
        };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A medicine with this barcode or QR code already exists.',
        );
      }

      throw error;
    }
  }

  // Find medicine locally first, then search MyHealthbox.
  async lookupByBarcode(code: string) {
    const normalizedCode = code?.trim();

    if (!normalizedCode) {
      throw new BadRequestException(
        'Barcode or QR code is required.',
      );
    }

    // 1. Search local medicine catalog first.
    const medicine = await this.prisma.medicine.findFirst({
      where: {
        isActive: true,
        OR: [
          { barcode: normalizedCode },
          { qrCode: normalizedCode },
        ],
      },
    });

    if (medicine) {
      return {
        source: 'LOCAL',
        found: true,
        medicine,
      };
    }

    // 2. External lookup requires a numeric GTIN.
    if (!/^\d{8,14}$/.test(normalizedCode)) {
      throw new BadRequestException(
        'Medicine was not found locally. External lookup requires an 8 to 14 digit GTIN.',
      );
    }

    // 3. Read MyHealthbox API key.
    const apiKey = this.configService.get<string>(
      'MYHEALTHBOX_API_KEY',
    );

    if (!apiKey) {
      throw new BadGatewayException(
        'MyHealthbox API key is not configured.',
      );
    }

    // 4. Search MyHealthbox.
    const url = new URL(
      'https://api.myhealthbox.eu/fulltext',
    );
    url.searchParams.set('q', normalizedCode);

    let response: Response;

    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return {
        source: 'NONE',
        found: false,
        externalLookupAvailable: false,
        message:
          'Medicine was not found locally. MyHealthbox is unavailable. You can register the medicine manually.',
      };
    }

    // 5. Handle rate limits and server errors.
    if (response.status === 429 || response.status >= 500) {
      return {
        source: 'NONE',
        found: false,
        externalLookupAvailable: false,
        message:
          'MyHealthbox is temporarily unavailable. You can register the medicine manually.',
      };
    }

    if (!response.ok) {
      throw new BadGatewayException(
        'MyHealthbox returned an unexpected response.',
      );
    }

    // 6. Read response with a size limit.
    const MAX_RESPONSE_SIZE = 256 * 1024;

    const contentLength = Number(
      response.headers.get('content-length') ?? 0,
    );

    if (contentLength > MAX_RESPONSE_SIZE) {
      throw new BadGatewayException(
        'External product response is too large.',
      );
    }

    let responseText: string;

    try {
      responseText = await response.text();
    } catch {
      throw new BadGatewayException(
        'Could not read the MyHealthbox response.',
      );
    }

    if (
      new TextEncoder().encode(responseText).length >
      MAX_RESPONSE_SIZE
    ) {
      throw new BadGatewayException(
        'External product response is too large.',
      );
    }

    let data: unknown;

    try {
      data = JSON.parse(responseText);
    } catch {
      throw new BadGatewayException(
        'Invalid JSON response received from MyHealthbox.',
      );
    }

    // 7. Validate the response structure.
    if (!Array.isArray(data)) {
      throw new BadGatewayException(
        'Unexpected MyHealthbox response format.',
      );
    }

    const products = data.filter(
      (item): item is MyHealthboxProduct =>
        typeof item === 'object' && item !== null,
    );

    // 8. Find an exact barcode match.
    const product = products.find((item) => {
      const barcodes = [
        ...(typeof item.barcode === 'string'
          ? item.barcode.split(',')
          : []),
        ...(typeof item.ean_code === 'string'
          ? [item.ean_code]
          : []),
      ].map((value) => value.trim());

      return barcodes.includes(normalizedCode);
    });

    if (!product) {
      return {
        source: 'MYHEALTHBOX',
        found: false,
        externalLookupAvailable: true,
        message:
          'No exact barcode match was found in MyHealthbox.',
      };
    }

    // 9. Return a preview only. Do not save external data automatically.
    return {
      source: 'MYHEALTHBOX',
      found: true,
      requiresVerification: true,
      product: {
        barcode: normalizedCode,
        name: product.name ?? null,
        commercialName: product.commercial_name ?? null,
        genericName: product.inn ?? null,
        composition: product.composition ?? null,
        dosageForm: product.pharmaceutical_form ?? null,
        manufacturer: product.mah ?? product.producer ?? null,
        prescriptionType: product.prescription_type ?? null,
      },
    };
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

    const existingStock =
      await this.prisma.pharmacyMedicine.findFirst({
        where: {
          pharmacyId,
          medicineId: dto.medicineId,
          batchNumber,
        },
      });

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
