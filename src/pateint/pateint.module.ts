import { Module } from '@nestjs/common';
import { PateintService } from './pateint.service';
import { PateintController } from './pateint.controller';

@Module({
  controllers: [PateintController],
  providers: [PateintService],
})
export class PateintModule {}
