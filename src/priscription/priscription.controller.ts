import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { PriscriptionService } from './priscription.service';
import { CreatePriscriptionDto } from './dto/create-priscription.dto';
import { UpdatePriscriptionDto } from './dto/update-priscription.dto';

@Controller('priscription')
export class PriscriptionController {
  constructor(private readonly priscriptionService: PriscriptionService) {}

  @Post()
  create(@Body() createPriscriptionDto: CreatePriscriptionDto) {
    return this.priscriptionService.create(createPriscriptionDto);
  }

  @Get()
  findAll() {
    return this.priscriptionService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.priscriptionService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePriscriptionDto: UpdatePriscriptionDto) {
    return this.priscriptionService.update(+id, updatePriscriptionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.priscriptionService.remove(+id);
  }
}
