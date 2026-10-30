import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BetterAuthGuard } from '../auth/guards/better-auth.guard';
import { PharmacyController } from './pharmacy.controller';
import { PharmacyService } from './pharmacy.service';
import { UsersService } from '../users/users.service';

@Module({
  imports: [AuthModule],
  controllers: [PharmacyController],
  providers: [PharmacyService, BetterAuthGuard ,UsersService],
})
export class PharmacyModule {}
