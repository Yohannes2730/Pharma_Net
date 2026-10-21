import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { PateintService } from './pateint.service';
import { CreatePatientDto } from './dto/create-pateint.dto';
import { UpdatePateintDto } from './dto/update-pateint.dto';

@Controller('pateints')
export class PateintController {
  constructor(private readonly pateintService: PateintService) {}

  @Post()
  create(@Body() createPateintDto: CreatePatientDto) {
    
  }

  
 

  
}
