
// import {
//   Controller,
//   Get,
//   Param,
//   Patch,
//   Body,
// } from '@nestjs/common';

// import { UsersService } from './users.service';
// import { UpdateUserDto } from './dto/update_user.dto';

// @Controller('users')
// export class UsersController {
//   constructor(
//     private readonly usersService: UsersService,
//   ) {}

//   // Get all users
//   @Get()
//   findAll() {
//     return this.usersService.findAll();
//   }

//   // Get one user by ID
//   @Get(':id')
//   findOne(@Param('id') id: string) {
//     return this.usersService.findOne(id);
//   }

//   // Update user profile
//   @Patch(':id')
//   update(
//     @Param('id') id: string,
//     @Body() updateUserDto: UpdateUserDto,
//   ) {
//     return this.usersService.update(id, updateUserDto);
//   }
// }
