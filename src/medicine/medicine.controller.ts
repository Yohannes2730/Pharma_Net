
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import { MedicineService } from './medicine.service';
import { AddPharmacyStockDto } from './dto/add-pharmacy-stock.dto';
import { BetterAuthGuard } from '../auth/guards/better-auth.guard';
import { RegisterPharmacyMedicineDto } from './dto/register-pharmacy-medicine.dto';
import { SearchMedicinesDto } from './dto/search-medicines.dto';
interface AuthenticatedRequest {
  auth?: {
    user: {
      id: string;
      role?: string;
    };
  };
}

@Controller('medicine')
@UseGuards(BetterAuthGuard)
export class MedicineController {
  constructor(
    private readonly medicineService: MedicineService,
  ) {}
// POST /medicine/pharmacy/:pharmacyId/register
// Register a new medicine and add its initial stock.
   @Post('pharmacy/:pharmacyId/register')
   registerPharmacyMedicine(
  @Param('pharmacyId') pharmacyId: string,
  @Body() dto: RegisterPharmacyMedicineDto,
  @Req() request: AuthenticatedRequest,
) {
  const actor = this.getActor(request);

  return this.medicineService.registerPharmacyMedicine(
    pharmacyId,
    dto,
    actor,
    );
  }
  // Extract authenticated user information.
  private getActor(request: AuthenticatedRequest) {
    const user = request.auth?.user;

    if (!user?.id) {
      throw new UnauthorizedException(
        'Authentication is required.',
      );
    }

    return {
      id: user.id,
      role: user.role ?? '',
    };
  }
  // GET /medicine/barcode/:code
  // Find medicine using barcode or QR code.
  @Get('barcode/:code')
  lookupByBarcode(
    @Param('code') code: string,
  ) {
    return this.medicineService.lookupByBarcode(code);
  }

  // GET /medicine/search?query=...
  @Get('search')
  searchOverTheCounterMedicines(
    @Query() query: SearchMedicinesDto,
  ) {
    return this.medicineService.searchOverTheCounterMedicines(query);
  }
  // POST /medicine/pharmacy/:pharmacyId/stock
  // Add medicine to pharmacy stock.
  @Post('pharmacy/:pharmacyId/stock')
  addPharmacyStock(
    @Param('pharmacyId') pharmacyId: string,
    @Body() dto: AddPharmacyStockDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = this.getActor(request);

    return this.medicineService.addPharmacyStock(
      pharmacyId,
      dto,
      actor,
    );
  }
  // GET /medicine/pharmacy/:pharmacyId/stock
  // Get all medicines in a pharmacy.
  @Get('pharmacy/:pharmacyId/stock')
  getPharmacyStock(
    @Param('pharmacyId') pharmacyId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = this.getActor(request);

    return this.medicineService.getPharmacyStock(
      pharmacyId,
      actor,
    );
  }
}
