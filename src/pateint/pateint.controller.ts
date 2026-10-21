
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
} from '@nestjs/common';

import { PateintService } from './pateint.service';
import { CreatePatientDto } from './dto/create-pateint.dto';

@Controller('pateints')
export class PateintController {
  constructor(private readonly pateintService: PateintService) {}

  @Post()
  create(@Body() dto: CreatePatientDto) {
    return this.pateintService.create(dto);
  }

  @Get()
  findAll() {
    return this.pateintService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.pateintService.findOne(id);
  }
}
