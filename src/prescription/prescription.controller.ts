
import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';

import type { FastifyRequest } from 'fastify';

import { PrescriptionsService } from './prescription.service';
import { BetterAuthGuard } from '../auth/guards/better-auth.guard';

import { FindNearbyPharmaciesDto } from './dto/find-nearby-pharmacies.dto';
import { CreatePrescriptionRequestDto } from './dto/create-prescription-request.dto';
import { UpdatePrescriptionRequestStatusDto } from './dto/update-prescription-request-status.dto';
import { PreparePrescriptionOfferDto } from './dto/prepare-prescription-offer.dto';

type AuthenticatedRequest = FastifyRequest & {
  auth: {
    user: {
      id: string;
      pharmacyId?: string;
    };
  };
};

@Controller('prescriptions')
@UseGuards(BetterAuthGuard)
export class PrescriptionsController {
  constructor(
    private readonly prescriptionsService: PrescriptionsService,
  ) {}

  // ------------------------------------------
  // UPLOAD PRESCRIPTION
  // ------------------------------------------

  @Post()
  async uploadPrescription(@Req() request: FastifyRequest) {
    const authRequest = request as AuthenticatedRequest;
    const userId = authRequest.auth.user.id;

    let fileBuffer: Buffer | undefined;
    let filename: string | undefined;
    let mimetype: string | undefined;
    let notes: string | undefined;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];

    const multipartRequest = request as FastifyRequest & {
      parts: () => AsyncIterableIterator<{
        type: 'file' | 'field';
        fieldname: string;
        filename?: string;
        mimetype?: string;
        value?: unknown;
        toBuffer: () => Promise<Buffer>;
      }>;
    };

    for await (const part of multipartRequest.parts()) {
      if (part.type === 'file') {
        if (fileBuffer) {
          throw new BadRequestException(
            'Only one prescription file is allowed',
          );
        }

        if (!part.mimetype || !allowedTypes.includes(part.mimetype)) {
          throw new BadRequestException(
            'Only JPEG, PNG, WEBP and PDF files are allowed',
          );
        }

        filename = part.filename;
        mimetype = part.mimetype;
        fileBuffer = await part.toBuffer();
      } else if (part.fieldname === 'notes') {
        notes =
          typeof part.value === 'string'
            ? part.value
            : undefined;
      }
    }

    if (!fileBuffer || !filename || !mimetype) {
      throw new BadRequestException(
        'Prescription file is required',
      );
    }

    return this.prescriptionsService.createPrescription({
      userId,
      buffer: fileBuffer,
      filename,
      mimetype,
      notes,
    });
  }

  // ------------------------------------------
  // FIND NEARBY PHARMACIES
  // ------------------------------------------

  @Get('nearby-pharmacies')
  findNearbyPharmacies(
    @Query() query: FindNearbyPharmaciesDto,
  ) {
    return this.prescriptionsService.findNearbyPharmacies(
      query.latitude,
      query.longitude,
      query.radius ?? 10,
    );
  }

  // ------------------------------------------
  // PATIENT CREATES REQUEST
  // ------------------------------------------

  @Post(':id/requests')
  async createRequest(
    @Param('id') prescriptionId: string,
    @Body() dto: CreatePrescriptionRequestDto,
    @Req() request: FastifyRequest,
  ) {
    const authRequest = request as AuthenticatedRequest;

    return this.prescriptionsService.createRequest(
      prescriptionId,
      authRequest.auth.user.id,
      dto,
    );
  }
  // ------------------------------------------
  // PATIENT HISTORY
  // ------------------------------------------

  @Get('my')
  async findMyPrescriptions(@Req() request: FastifyRequest) {
    const authRequest = request as AuthenticatedRequest;

    return this.prescriptionsService.findMyPrescriptions(
      authRequest.auth.user.id,
    );
  }
  // ------------------------------------------
  // PATIENT VIEW PRESCRIPTION
  // ------------------------------------------

  @Get(':id')
  async findOne(
    @Param('id') prescriptionId: string,
    @Req() request: FastifyRequest,
  ) {
    const authRequest = request as AuthenticatedRequest;

    return this.prescriptionsService.findOne(
      prescriptionId,
      authRequest.auth.user.id,
    );
  }

  // ------------------------------------------
  // PHARMACY INCOMING REQUESTS
  // ------------------------------------------

  @Get('pharmacy/requests')
  async findPharmacyRequests(@Req() request: FastifyRequest) {
    const authRequest = request as AuthenticatedRequest;
    return this.prescriptionsService.findPharmacyRequests(
      authRequest.auth.user.id,
    );
  }

  @Post('requests/:requestId/offer')
  prepareOffer(
    @Param('requestId') requestId: string,
    @Body() dto: PreparePrescriptionOfferDto,
    @Req() request: FastifyRequest,
  ) {
    const authRequest = request as AuthenticatedRequest;
    return this.prescriptionsService.prepareOffer(
      requestId,
      authRequest.auth.user.id,
      dto.items,
    );
  }

  @Post('requests/:requestId/confirm')
  confirmOffer(
    @Param('requestId') requestId: string,
    @Req() request: FastifyRequest,
  ) {
    const authRequest = request as AuthenticatedRequest;
    return this.prescriptionsService.respondToOffer(
      requestId,
      authRequest.auth.user.id,
      true,
    );
  }

  @Post('requests/:requestId/decline')
  declineOffer(
    @Param('requestId') requestId: string,
    @Req() request: FastifyRequest,
  ) {
    const authRequest = request as AuthenticatedRequest;
    return this.prescriptionsService.respondToOffer(
      requestId,
      authRequest.auth.user.id,
      false,
    );
  }

  // ------------------------------------------
  // PHARMACY UPDATES REQUEST
  // ------------------------------------------

  @Patch('requests/:requestId/status')
  async updateRequestStatus(
    @Param('requestId') requestId: string,
    @Body() dto: UpdatePrescriptionRequestStatusDto,
    @Req() request: FastifyRequest,
  ) {
    const authRequest = request as AuthenticatedRequest;

    return this.prescriptionsService.updateRequestStatus(
      requestId,
      authRequest.auth.user.id,
      dto,
    );
  }
}
