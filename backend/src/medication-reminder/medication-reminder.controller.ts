
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { FastifyRequest } from 'fastify';

import { BetterAuthGuard } from '../auth/guards/better-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

import { MedicationReminderService } from './medication-reminder.service';
import { CreateMedicationScheduleDto } from './dto/create-medication-schedule.dto';
import { UpdateMedicationReminderDto } from './dto/update-medication-reminder.dto';

interface AuthenticatedRequest extends FastifyRequest {
  auth: {
    user: {
      id: string;
      role?: string;
    };
  };
}

@Controller('medication-reminders')
@UseGuards(BetterAuthGuard)
export class MedicationReminderController {
  constructor(
    private readonly medicationReminderService: MedicationReminderService,
    private readonly prisma: PrismaService,
  ) {}

  // ==========================================
  // GET AUTHENTICATED PATIENT PROFILE ID
  // ==========================================

  private async getPatientId(req: AuthenticatedRequest): Promise<string> {
    if (req.auth.user.role !== 'PATIENT') {
      throw new ForbiddenException(
        'Only patients can access medication reminders.',
      );
    }

    const patient = await this.prisma.patientProfile.findUnique({
      where: {
        userId: req.auth.user.id,
      },
      select: {
        id: true,
      },
    });

    if (!patient) {
      throw new ForbiddenException(
        'Patient profile not found.',
      );
    }

    return patient.id;
  }

  // ==========================================
  // CREATE MEDICATION SCHEDULE
  // POST /medication-reminders/schedules
  // ==========================================

  @Post('schedules')
  async createSchedule(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateMedicationScheduleDto,
  ) {
    const patientId = await this.getPatientId(req);

    return this.medicationReminderService.createSchedule(
      patientId,
      dto,
    );
  }

  // ==========================================
  // GET ALL PATIENT SCHEDULES
  // GET /medication-reminders/schedules
  // ==========================================

  @Get('schedules')
  async getMySchedules(@Req() req: AuthenticatedRequest) {
    const patientId = await this.getPatientId(req);

    return this.medicationReminderService.getMySchedules(
      patientId,
    );
  }

  // ==========================================
  // GET ONE MEDICATION SCHEDULE
  // GET /medication-reminders/schedules/:scheduleId
  // ==========================================

  @Get('schedules/:scheduleId')
  async getScheduleById(
    @Req() req: AuthenticatedRequest,
    @Param('scheduleId') scheduleId: string,
  ) {
    const patientId = await this.getPatientId(req);

    return this.medicationReminderService.getScheduleById(
      patientId,
      scheduleId,
    );
  }

  // ==========================================
  // UPDATE REMINDER STATUS
  // PATCH /medication-reminders/reminders/:reminderId/status
  // ==========================================

  @Patch('reminders/:reminderId/status')
  async updateReminderStatus(
    @Req() req: AuthenticatedRequest,
    @Param('reminderId') reminderId: string,
    @Body() dto: UpdateMedicationReminderDto,
  ) {
    const patientId = await this.getPatientId(req);

    return this.medicationReminderService.updateReminderStatus(
      patientId,
      reminderId,
      dto,
    );
  }

  // ==========================================
  // DEACTIVATE MEDICATION SCHEDULE
  // PATCH /medication-reminders/schedules/:scheduleId/deactivate
  // ==========================================

  @Patch('schedules/:scheduleId/deactivate')
  async deactivateSchedule(
    @Req() req: AuthenticatedRequest,
    @Param('scheduleId') scheduleId: string,
  ) {
    const patientId = await this.getPatientId(req);

    return this.medicationReminderService.deactivateSchedule(
      patientId,
      scheduleId,
    );
  }
}
