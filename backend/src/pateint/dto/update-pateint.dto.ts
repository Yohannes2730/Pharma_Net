import { PartialType } from '@nestjs/mapped-types';
import { CreatePatientDto } from './create-pateint.dto';

export class UpdatePateintDto extends PartialType(CreatePatientDto) {}
