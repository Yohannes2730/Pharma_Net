import { Injectable } from '@nestjs/common';
import { CreatePatientDto } from './dto/create-pateint.dto';
import { UpdatePateintDto } from './dto/update-pateint.dto';

@Injectable()
export class PateintService {
  create(createPateintDto: CreatePatientDto) {
    return 'This action adds a new pateint';
  }


  findAll() {
    return `This action returns all pateint`;
  }

  findOne(id: number) {
    return `This action returns a #${id} pateint`;
  }


  update(id: number, updatePateintDto: UpdatePateintDto) {
    return `This action updates a #${id} pateint`;
  }

  remove(id: number) {
    return `This action removes a #${id} pateint`;
  }
}
