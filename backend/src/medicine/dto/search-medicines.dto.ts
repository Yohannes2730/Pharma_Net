import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SearchMedicinesDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  query?: string;
}
