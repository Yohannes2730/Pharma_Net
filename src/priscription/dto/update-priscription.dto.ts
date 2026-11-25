import { PartialType } from '@nestjs/mapped-types';
import { CreatePriscriptionDto } from './create-priscription.dto';

export class UpdatePriscriptionDto extends PartialType(CreatePriscriptionDto) {}
