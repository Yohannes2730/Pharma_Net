
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';

import type { FastifyRequest } from 'fastify';

import { OrderService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';

import { BetterAuthGuard } from '../auth/guards/better-auth.guard';

type AuthenticatedRequest = FastifyRequest & {
  auth: {
    user: {
      id: string;
    };
  };
};

@Controller('orders')
@UseGuards(BetterAuthGuard)
export class OrderController {
  constructor(
    private readonly orderService: OrderService,
  ) {}

  // ==========================================
  // PATIENT ENDPOINTS
  // ==========================================

  // POST /orders
  // Patient creates a normal medicine order.
  @Post()
  createOrder(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateOrderDto,
  ) {
    return this.orderService.createOrder(
      req.auth.user.id,
      dto,
    );
  }

  // GET /orders
  // Patient views their own orders.
  @Get()
  getMyOrders(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.orderService.getMyOrders(
      req.auth.user.id,
    );
  }

  // ==========================================
  // PHARMACY ENDPOINTS
  // ==========================================

  // GET /orders/pharmacy
  // Pharmacy admin or pharmacist views pharmacy orders.
  @Get('pharmacy')
  getPharmacyOrders(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.orderService.getPharmacyOrders(
      req.auth.user.id,
    );
  }

  // GET /orders/pharmacy/:id
  // Pharmacy user views a specific pharmacy order.
  @Get('pharmacy/:id')
  getPharmacyOrder(
    @Req() req: AuthenticatedRequest,
    @Param('id') orderId: string,
  ) {
    return this.orderService.getPharmacyOrder(
      req.auth.user.id,
      orderId,
    );
  }

  // PATCH /orders/:id/status
  // Pharmacy admin or pharmacist updates order status.
  @Patch(':id/status')
  updateOrderStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') orderId: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.orderService.updateOrderStatus(
      req.auth.user.id,
      orderId,
      dto,
    );
  }

  // ==========================================
  // PATIENT ORDER DETAILS
  // ==========================================

  // GET /orders/:id
  // Patient views a specific order.
  @Get(':id')
  getMyOrder(
    @Req() req: AuthenticatedRequest,
    @Param('id') orderId: string,
  ) {
    return this.orderService.getMyOrder(
      req.auth.user.id,
      orderId,
    );
  }
}
