import { Module } from '@nestjs/common';
import { PriscriptionService } from './priscription.service';
import { PriscriptionController } from './priscription.controller';

@Module({
  controllers: [PriscriptionController],
  providers: [PriscriptionService],
})
export class PriscriptionModule {}
