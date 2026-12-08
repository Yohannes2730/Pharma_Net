//Used when a pharmacist corrects inventory quantities.
import {
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

import { Type } from 'class-transformer';

export class AdjustStockDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  newQuantity: number;

  @IsString()
  reason: string;
}
