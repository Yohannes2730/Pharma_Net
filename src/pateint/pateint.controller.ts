import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { PateintService } from './pateint.service';
import { CreatePatientDto } from './dto/create-pateint.dto';
import { UpdatePateintDto } from './dto/update-pateint.dto';

@Controller('pateint')
export class PateintController {
  constructor(private readonly pateintService: PateintService) {}

  @Post()
  create(@Body() createPateintDto: CreatePatientDto) {
    return this.pateintService.create(createPateintDto);
  }

  
  @Get()
  findAll() {
    return this.pateintService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.pateintService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePateintDto: UpdatePateintDto) {
    return this.pateintService.update(+id, updatePateintDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.pateintService.remove(+id);
  }
}
