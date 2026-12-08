//Used when medicine is returned to a pharmacy.
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

import { Type } from 'class-transformer';

export class RecordStockReturnDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;

  @IsString()
  reason: string;

  @IsBoolean()
  restock: boolean;
}
