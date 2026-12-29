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
import { SearchMedicinesDto } from './dto/search-medicines.dto';

interface MedicineActor {
  id: string;
  role: string;
}

interface GtinHubProduct {
  name?: unknown;
  brand?: unknown;
  description?: unknown;
  category?: unknown;
  image_url?: unknown;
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
      // 1. Create medicine in the central catalog.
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
          requiresPrescription: dto.requiresPrescription,
        },
      });

      // 2. Add initial stock to this pharmacy.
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
        message: 'Medicine registered and added to pharmacy stock successfully.',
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
  // Find medicine locally first, then search GTINHub.
  async lookupByBarcode(code: string) {
    const normalizedCode = code?.trim();

    if (!normalizedCode) {
      throw new BadRequestException(
        'Barcode or QR code is required.',
      );
    }
    // 1. Search the local medicine catalog first.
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
    // 2. GTINHub lookup currently accepts numeric GTIN codes.
    if (!/^\d{8,14}$/.test(normalizedCode)) {
      throw new BadRequestException(
        'Medicine was not found locally. External lookup requires an 8 to 14 digit GTIN.',
      );
    }

    // 3. Use a fixed external API host.
        // 3. Use a fixed external API host.
    const url =
      `https://gtinhub.com/api/v1/product/${encodeURIComponent(normalizedCode)}`;

    const apiKey = this.configService.get<string>(
      'GTINHUB_API_KEY',
    );

    let response: Response;

    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(apiKey ? { 'X-API-Key': apiKey } : {}),
        },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      return {
        source: 'NONE',
        found: false,
        externalLookupAvailable: false,
        message:
          'Medicine was not found locally. External lookup is unavailable. You can register the medicine manually.',
      };
    }
    // Handle external API rate limits and server errors gracefully.
    if (
      response.status === 429 ||
      response.status >= 500
    ) {
      return {
        source: 'NONE',
        found: false,
        externalLookupAvailable: false,
        message:
          'Medicine was not found locally. GTINHub is temporarily unavailable. You can register the medicine manually.',
      };
    }

    if (response.status === 404) {
      return {
        source: 'GTINHUB',
        found: false,
        externalLookupAvailable: true,
        message: 'No product information was found for this barcode.',
      };
    }

    if (!response.ok) {
      throw new BadGatewayException(
        'GTINHub returned an unexpected response.',
      );
    }

    // 4. Read the external response with a size limit.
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
        'Could not read the GTINHub response.',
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
        'Invalid response received from GTINHub.',
      );
    }

    // 5. Validate the response structure.
    if (
      typeof data !== 'object' ||
      data === null ||
      !('found' in data) ||
      data.found !== true ||
      !('product' in data) ||
      typeof data.product !== 'object' ||
      data.product === null
    ) {
      throw new NotFoundException(
        'No product information was found for this barcode.',
      );
    }

    const product = data.product as GtinHubProduct;

    // 6. Validate basic external product information.
    const productName =
      typeof product.name === 'string'
        ? product.name.trim()
        : '';

    const productCategory =
      typeof product.category === 'string'
        ? product.category.trim()
        : '';

    if (!productName) {
      return {
        source: 'GTINHUB',
        found: false,
        requiresVerification: true,
        message:
          'External product has no valid name. Please verify and register manually.',
      };
    }

    // Reject clearly non-pharmaceutical products. This is only a basic
    // filter; it does not prove that an external result is a medicine.
    const nonMedicineKeywords =
      /\b(vehicle|automotive|car|engine oil|lubricant)\b/i;

    if (
      nonMedicineKeywords.test(
        `${productName} ${productCategory}`,
      )
    ) {
      return {
        source: 'GTINHUB',
        found: false,
        requiresVerification: true,
        message:
          'External product is not recognized as a medicine. Please verify and register manually.',
      };
    }

    // 7. Accept only HTTPS images hosted by GTINHub.
    let imageUrl: string | null = null;

    if (typeof product.image_url === 'string') {
      try {
        const parsedUrl = new URL(product.image_url);

        if (
          parsedUrl.protocol === 'https:' &&
          parsedUrl.hostname === 'gtinhub.com'
        ) {
          imageUrl = parsedUrl.toString();
        }
      } catch {
        imageUrl = null;
      }
    }

    // 8. Return a preview only. Do not automatically save it
    // because external product data may be inaccurate.
    return {
      source: 'GTINHUB',
      found: true,
      requiresVerification: true,
      product: {
        gtin: normalizedCode,
        name: productName,
        brand:
          typeof product.brand === 'string'
            ? product.brand
            : null,
        description:
          typeof product.description === 'string'
            ? product.description
            : null,
        category: productCategory || null,
        imageUrl,
      },
    };
  }

  async searchOverTheCounterMedicines(dto: SearchMedicinesDto) {
    const query = dto.query?.trim();
    const searchFilter = query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' as const } },
            { genericName: { contains: query, mode: 'insensitive' as const } },
            { brandName: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {};

    return this.prisma.pharmacyMedicine.findMany({
      where: {
        isAvailable: true,
        quantity: { gt: 0 },
        medicine: {
          isActive: true,
          requiresPrescription: false,
          ...searchFilter,
        },
        pharmacy: {
          status: { in: [PharmacyStatus.APPROVED, PharmacyStatus.ACTIVE] },
        },
      },
      select: {
        id: true,
        quantity: true,
        sellingPrice: true,
        medicine: {
          select: {
            id: true,
            name: true,
            genericName: true,
            brandName: true,
            strength: true,
            dosageForm: true,
            manufacturer: true,
          },
        },
        pharmacy: {
          select: {
            id: true,
            name: true,
            region: true,
            cityZone: true,
          },
        },
      },
      orderBy: [{ medicine: { name: 'asc' } }, { createdAt: 'desc' }],
      take: 50,
    });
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
    // medicine, and batch number.
    const existingStock =
      await this.prisma.pharmacyMedicine.findFirst({
        where: {
          pharmacyId,
          medicineId: dto.medicineId,
          batchNumber,
        },
      });

    // Increase quantity when the same batch already exists.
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

    // Create a new stock batch when it does not exist.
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