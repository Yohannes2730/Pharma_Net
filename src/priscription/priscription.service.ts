import { Injectable } from '@nestjs/common';
import { CreatePriscriptionDto } from './dto/create-priscription.dto';
import { UpdatePriscriptionDto } from './dto/update-priscription.dto';

@Injectable()
export class PriscriptionService {
  create(createPriscriptionDto: CreatePriscriptionDto) {
    return 'This action adds a new priscription';
  }

  findAll() {
    return `This action returns all priscription`;
  }

  findOne(id: number) {
    return `This action returns a #${id} priscription`;
  }

  update(id: number, updatePriscriptionDto: UpdatePriscriptionDto) {
    return `This action updates a #${id} priscription`;
  }

  remove(id: number) {
    return `This action removes a #${id} priscription`;
  }
}
