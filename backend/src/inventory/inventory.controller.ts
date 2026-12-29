
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { FastifyRequest } from 'fastify';

import { InventoryService } from './inventory.service';
import { AddStockDto } from './dto/add-stock.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { RecordStockReturnDto } from './dto/record-stock-return.dto';
import { BetterAuthGuard } from '../auth/guards/better-auth.guard';

type AuthenticatedRequest = FastifyRequest & {
  auth: {
    user: {
      id: string;
    };
  };
};

@Controller('inventory')
@UseGuards(BetterAuthGuard)
export class InventoryController {
  constructor(
    private readonly inventoryService: InventoryService,
  ) {}

  @Post('stock')
  async addStock(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AddStockDto,
  ) {
    const userId = req.auth.user.id;
    const pharmacy = await this.inventoryService.getUserPharmacy(userId);

    return this.inventoryService.addStock(
      pharmacy.id,
      userId,
      dto,
    );
  }

  @Patch('stock/:id/adjust')
  async adjustStock(
    @Req() req: AuthenticatedRequest,
    @Param('id') stockId: string,
    @Body() dto: AdjustStockDto,
  ) {
    const userId = req.auth.user.id;
    const pharmacy = await this.inventoryService.getUserPharmacy(userId);

    return this.inventoryService.adjustStock(
      pharmacy.id,
      userId,
      stockId,
      dto,
    );
  }

  @Post('stock/:id/return')
  async recordStockReturn(
    @Req() req: AuthenticatedRequest,
    @Param('id') stockId: string,
    @Body() dto: RecordStockReturnDto,
  ) {
    const userId = req.auth.user.id;
    const pharmacy = await this.inventoryService.getUserPharmacy(userId);

    return this.inventoryService.recordStockReturn(
      pharmacy.id,
      userId,
      stockId,
      dto,
    );
  }

  @Get('stock')
  async getInventory(
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = req.auth.user.id;
    const pharmacy = await this.inventoryService.getUserPharmacy(userId);

    return this.inventoryService.getInventory(pharmacy.id);
  }

  @Get('stock/:id/history')
  async getStockHistory(
    @Req() req: AuthenticatedRequest,
    @Param('id') stockId: string,
  ) {
    const userId = req.auth.user.id;
    const pharmacy = await this.inventoryService.getUserPharmacy(userId);

    return this.inventoryService.getStockHistory(
      pharmacy.id,
      stockId,
    );
  }
}
