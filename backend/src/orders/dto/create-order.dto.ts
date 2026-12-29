
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';

import { Type } from 'class-transformer';
import { OrderType } from '@prisma/client';
import { CreateOrderItemDto } from './create-order-item.dto';

export class CreateOrderDto {
  @IsString()
  pharmacyId: string;

  @IsEnum(OrderType)
  orderType: OrderType;

  @ValidateIf((o) => o.orderType === OrderType.DELIVERY)
  @IsString()
  @MinLength(5)
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  patientNote?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
