
import { Module } from '@nestjs/common';
import { PateintController } from './pateint.controller';
import { PateintService } from './pateint.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { UsersService } from '../users/users.service';
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [PateintController],
  providers: [PateintService ,UsersService],
})
export class PateintModule {}
