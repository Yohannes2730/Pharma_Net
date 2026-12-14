
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import {
  MedicationFrequency,
  MedicationReminderStatus,
  MedicationDurationUnit,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreateMedicationScheduleDto } from './dto/create-medication-schedule.dto';
import { UpdateMedicationReminderDto } from './dto/update-medication-reminder.dto';

// ==========================================
// DATE AND TIME HELPERS
// ==========================================

function getLocalDateKey(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addDuration(
  dateKey: string,
  value: number,
  unit: MedicationDurationUnit,
): string {
  const [year, month, day] = dateKey.split('-').map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));

  if (unit === MedicationDurationUnit.DAY) {
    date.setUTCDate(date.getUTCDate() + value);
  } else if (unit === MedicationDurationUnit.WEEK) {
    date.setUTCDate(date.getUTCDate() + value * 7);
  } else {
    const targetMonth = date.getUTCMonth() + value;
    const lastDay = new Date(
      Date.UTC(date.getUTCFullYear(), targetMonth + 1, 0),
    ).getUTCDate();

    date.setUTCDate(1);
    date.setUTCMonth(targetMonth);
    date.setUTCDate(Math.min(day, lastDay));
  }

  return date.toISOString().slice(0, 10);
}

function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Converts a local date/time in the given timezone into a UTC Date.
function localDateTimeToUtc(
  dateKey: string,
  time: string,
  timezone: string,
): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);

  const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
  let result = targetUtc;

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',      
    hourCycle: 'h23',
  });

  // Correct the UTC value until it represents the desired local time.
  for (let i = 0; i < 4; i++) {
    const parts = formatter.formatToParts(new Date(result));

    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value);

    const representedUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
    );

    const difference = targetUtc - representedUtc;

    if (difference === 0) break;

    result += difference;
  }

  return new Date(result);
}

// ==========================================
// SERVICE
// ==========================================

@Injectable()
export class MedicationReminderService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // GENERATE REMINDER DATES
  // ==========================================

  private generateReminderDates(
    dto: CreateMedicationScheduleDto,
    startDate: Date,
    endDate: Date,
    timezone: string,
  ): Date[] {
    const reminders: Date[] = [];

    // AS_NEEDED medicines do not receive automatic reminders.
    if (dto.frequency === MedicationFrequency.AS_NEEDED) {
      return reminders;
    }

    // Interval-based frequencies.
    const intervalHours: Partial<Record<MedicationFrequency, number>> = {
      [MedicationFrequency.EVERY_4_HOURS]: 4,
      [MedicationFrequency.EVERY_6_HOURS]: 6,
      [MedicationFrequency.EVERY_8_HOURS]: 8,
      [MedicationFrequency.EVERY_12_HOURS]: 12,
    };

    const interval = intervalHours[dto.frequency];

    if (interval) {
      const intervalMs = interval * 60 * 60 * 1000;

      for (
        let current = startDate.getTime();
        current < endDate.getTime();
        current += intervalMs
      ) {
        reminders.push(new Date(current));
      }

      return reminders;
    }

    // Daily, bedtime and custom schedules use the specified local times.
    if (!dto.reminderTimes?.length) {
      throw new BadRequestException(
        'At least one reminder time is required for this frequency.',
      );
    }

    const times = [...new Set(dto.reminderTimes)].sort();

    if (
      dto.frequency === MedicationFrequency.ONCE_DAILY &&
      times.length !== 1
    ) {
      throw new BadRequestException(
        'ONCE_DAILY requires exactly one reminder time.',
      );
    }

    if (
      dto.frequency === MedicationFrequency.TWICE_DAILY &&
      times.length !== 2
    ) {
      throw new BadRequestException(
        'TWICE_DAILY requires exactly two reminder times.',
      );
    }

    if (
      dto.frequency === MedicationFrequency.THREE_TIMES_DAILY &&
      times.length !== 3
    ) {
      throw new BadRequestException(
        'THREE_TIMES_DAILY requires exactly three reminder times.',
      );
    }

    if (
      dto.frequency === MedicationFrequency.FOUR_TIMES_DAILY &&
      times.length !== 4
    ) {
      throw new BadRequestException(
        'FOUR_TIMES_DAILY requires exactly four reminder times.',
      );
    }

    if (
      dto.frequency === MedicationFrequency.AT_BEDTIME &&
      times.length !== 1
    ) {
      throw new BadRequestException(
        'AT_BEDTIME requires exactly one reminder time.',
      );
    }

    const startKey = getLocalDateKey(startDate, timezone);
    const endKey = getLocalDateKey(endDate, timezone);

    for (
      let currentDate = startKey;
      currentDate < endKey;
      currentDate = addDays(currentDate, 1)
    ) {
      for (const time of times) {
        const scheduledAt = localDateTimeToUtc(
          currentDate,
          time,
          timezone,
        );

        if (
          scheduledAt >= startDate &&
          scheduledAt < endDate
        ) {
          reminders.push(scheduledAt);
        }
      }
    }

    return reminders;
  }

  // ==========================================
  // CREATE MEDICATION SCHEDULE
  // ==========================================

  async createSchedule(
    patientId: string,
    dto: CreateMedicationScheduleDto,
  ) {
    const timezone = dto.timezone || 'Africa/Addis_Ababa';

    // Validate timezone.
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    } catch {
      throw new BadRequestException('Invalid timezone.');
    }

    if (dto.durationValue < 1) {
      throw new BadRequestException(
        'Duration must be at least one.',
      );
    }

    const startDate = new Date(dto.startDate);

    if (Number.isNaN(startDate.getTime())) {
      throw new BadRequestException('Invalid start date.');
    }

    // Verify the prescription item and patient ownership.
    const prescriptionItem =
      await this.prisma.prescriptionRequestItem.findUnique({
        where: {
          id: dto.prescriptionRequestItemId,
        },
        include: {
          prescriptionRequest: {
            include: {
              prescription: true,
            },
          },
        },
      });

    if (!prescriptionItem) {
      throw new NotFoundException(
        'Prescription item not found.',
      );
    }

    const request = prescriptionItem.prescriptionRequest;

    if (request.prescription.patientId !== patientId) {
      throw new ForbiddenException(
        'You cannot create a schedule for another patient.',
      );
    }

    if (request.status !== 'CONFIRMED') {
      throw new BadRequestException(
        'Medication schedules can only be created after the patient confirms the pharmacist offer.',
      );
    }

    // Calculate treatment end date using calendar duration.
    const startDateKey = getLocalDateKey(startDate, timezone);

    const endDateKey = addDuration(
      startDateKey,
      dto.durationValue,
      dto.durationUnit,
    );

    const endDate = localDateTimeToUtc(
      endDateKey,
      '00:00',
      timezone,
    );

    if (endDate <= startDate) {
      throw new BadRequestException(
        'The treatment end date must be after the start date.',
      );
    }

    // Generate individual reminder records.
    const reminderDates = this.generateReminderDates(
      dto,
      startDate,
      endDate,
      timezone,
    );

    // Create schedule and reminders atomically.
    return this.prisma.$transaction(async (tx) => {
      const schedule = await tx.medicationSchedule.create({
        data: {
          patientId,
          prescriptionRequestItemId:
            dto.prescriptionRequestItemId,

          // Use the medicine name from the confirmed offer.
          medicineName: prescriptionItem.medicineName,

          dosage: dto.dosage,
          frequency: dto.frequency,
          instructions: dto.instructions,
          reminderTimes: dto.reminderTimes ?? [],

          durationValue: dto.durationValue,
          durationUnit: dto.durationUnit,

          startDate,
          endDate,
          timezone,
        },
      });

      if (reminderDates.length > 0) {
        await tx.medicationReminder.createMany({
          data: reminderDates.map((scheduledAt) => ({
            scheduleId: schedule.id,
            scheduledAt,
          })),
        });
      }

      return tx.medicationSchedule.findUnique({
        where: {
          id: schedule.id,
        },
        include: {
          reminders: {
            orderBy: {
              scheduledAt: 'asc',
            },
          },
        },
      });
    });
  }

  // ==========================================
  // GET PATIENT SCHEDULES
  // ==========================================

  async getMySchedules(patientId: string) {
    return this.prisma.medicationSchedule.findMany({
      where: {
        patientId,
      },
      include: {
        reminders: {
          orderBy: {
            scheduledAt: 'asc',
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // ==========================================
  // GET ONE MEDICATION SCHEDULE
  // ==========================================

  async getScheduleById(
    patientId: string,
    scheduleId: string,
  ) {
    const schedule =
      await this.prisma.medicationSchedule.findFirst({
        where: {
          id: scheduleId,
          patientId,
        },
        include: {
          reminders: {
            orderBy: {
              scheduledAt: 'asc',
            },
          },
        },
      });

    if (!schedule) {
      throw new NotFoundException(
        'Medication schedule not found.',
      );
    }

    return schedule;
  }

  // ==========================================
  // UPDATE REMINDER STATUS
  // ==========================================

  async updateReminderStatus(
    patientId: string,
    reminderId: string,
    dto: UpdateMedicationReminderDto,
  ) {
    if (
      dto.status !== MedicationReminderStatus.TAKEN &&
      dto.status !== MedicationReminderStatus.SKIPPED
    ) {
      throw new BadRequestException(
        'Patients can only mark reminders as TAKEN or SKIPPED.',
      );
    }

    const reminder =
      await this.prisma.medicationReminder.findFirst({
        where: {
          id: reminderId,
          schedule: {
            patientId,
          },
        },
      });

    if (!reminder) {
      throw new NotFoundException(
        'Medication reminder not found.',
      );
    }

    if (
      reminder.status !== MedicationReminderStatus.PENDING &&
      reminder.status !== MedicationReminderStatus.SENT
    ) {
      throw new BadRequestException(
        'This reminder has already been completed or cannot be updated.',
      );
    }

    return this.prisma.medicationReminder.update({
      where: {
        id: reminderId,
      },
      data: {
        status: dto.status,
        takenAt:
          dto.status === MedicationReminderStatus.TAKEN
            ? new Date()
            : null,
        skippedAt:
          dto.status === MedicationReminderStatus.SKIPPED
            ? new Date()
            : null,
      },
    });
  }

  // ==========================================
  // DEACTIVATE MEDICATION SCHEDULE
  // ==========================================

  async deactivateSchedule(
    patientId: string,
    scheduleId: string,
  ) {
    const schedule =
      await this.prisma.medicationSchedule.findFirst({
        where: {
          id: scheduleId,
          patientId,
        },
      });

    if (!schedule) {
      throw new NotFoundException(
        'Medication schedule not found.',
      );
    }

    if (!schedule.isActive) {
      throw new BadRequestException(
        'Medication schedule is already inactive.',
      );
    }

    return this.prisma.medicationSchedule.update({
      where: {
        id: scheduleId,
      },
      data: {
        isActive: false,
      },
    });
  }
}
