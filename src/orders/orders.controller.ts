
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';

import { FastifyRequest } from 'fastify';

import { OrderService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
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
  @Get('pharmacy')
  getPharmacyOrders(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.orderService.getPharmacyOrders(
      req.auth.user.id,
    );
  }

  // GET /orders/pharmacy/:id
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

  // GET /orders/:id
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
