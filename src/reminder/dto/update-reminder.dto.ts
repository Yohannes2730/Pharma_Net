import { PartialType } from '@nestjs/mapped-types';
import { CreateReminderDto } from './create-medication-schedule.dto';

export class UpdateReminderDto extends PartialType(CreateReminderDto) {}
