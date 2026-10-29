
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { PateintService } from './pateint.service';
import { CreatePatientDto } from './dto/create-pateint.dto';
import { BetterAuthGuard } from '../auth/guards/better-auth.guard';
import { UsersService } from '../users/users.service';
import  {CreatePharmacyAdminDto} from '../pharmacy/dto/create-Pharmacy-admin.dto';
type AuthenticatedRequest = FastifyRequest & {
  auth: {
    user: {
      id: string;
      role: string;
    };
  };
};

@Controller('pateints')
export class PateintController {
constructor(
  private readonly pateintService: PateintService,
  private readonly usersService: UsersService,
) {}
  // Public: new patient registration
  @Post()
  create(@Body() dto: CreatePatientDto) {
    return this.pateintService.create(dto);
  }

  // Only SUPER_ADMIN can list every patient
  @UseGuards(BetterAuthGuard)
  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    if (req.auth.user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only super administrators can list all patients.',
      );
    }
    return this.pateintService.findAll();
  }

  // Authenticated users can access their own profile only
  @UseGuards(BetterAuthGuard)
  @Get('me')
  findMyProfile(@Req() req: AuthenticatedRequest) {
    return this.pateintService.findMyProfile(req.auth.user.id);
  }
// Only SUPER_ADMIN can create Pharmacy Admin accounts.
@UseGuards(BetterAuthGuard)
@Post('pharmacy-admin')
createPharmacyAdmin(
  @Body() dto: CreatePharmacyAdminDto,
  @Req() req: AuthenticatedRequest,
) {
  if (req.auth.user.role !== 'SUPER_ADMIN') {
    throw new ForbiddenException(
      'Only super administrators can create Pharmacy Admin accounts.',
    );
  }

  return this.usersService.createPharmacyAdmin(dto);
}
  // A patient can access only their own profile by ID
  @UseGuards(BetterAuthGuard)
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.pateintService.findOne(
      id,
      req.auth.user.id,
    );
  }
}
