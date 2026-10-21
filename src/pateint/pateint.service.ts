import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePatientDto } from './dto/create-pateint.dto';
import { UpdatePateintDto } from './dto/update-pateint.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PateintService {
  constructor(private readonly prisma :PrismaService){}

  async findAll(){
    return this.prisma.patientProfile.findMany({
      select :{
        id :true,
        firstName :true,
        lastName :true,
        email :true,
        phoneNumber :true,
        region :true,
        cityZone :true,
        subCity :true,
        woreda :true,
        streetAddress :true

      },
    
    });
  }
  async findOne(id :string){
    const pateint = await this.prisma.patientProfile.findUnique({
      where:{ id },
      select :{
        id :true,
        firstName :true,
        lastName :true,
        email :true,
        phoneNumber :true,
        region :true,
        cityZone :true,
        subCity :true,
        woreda :true,
        streetAddress :true

      },
      
    });
    if (!pateint){
        throw new NotFoundException('User not found');
      }
      return pateint;
  }

}
