
import {
  IsInt,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateOrderItemDto {
  @IsString()
  pharmacyMedicineId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}
