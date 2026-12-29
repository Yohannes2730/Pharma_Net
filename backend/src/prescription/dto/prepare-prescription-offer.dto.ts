import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PrescriptionOfferItemDto {
  @IsString()
  pharmacyMedicineId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}

export class PreparePrescriptionOfferDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PrescriptionOfferItemDto)
  items: PrescriptionOfferItemDto[];
}
