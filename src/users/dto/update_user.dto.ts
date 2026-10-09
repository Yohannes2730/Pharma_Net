
import { PartialType, PickType } from '@nestjs/mapped-types';
import { CreateUserDto } from './register_user.dto';

export class UpdateUserDto extends PartialType(
  PickType(CreateUserDto, [
    'firstName',
    'lastName',
    'email',
    'phoneNumber',
  ] as const),
) {}
