import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';

import { BetterAuthGuard } from '../auth/guards/better-auth.guard';
import { CreatePharmacyDto } from './dto/create-pharmacy.dto';
import { UpdatePharmacyDto } from './dto/update-pharmacy.dto';
import { UpdatePharmacyStatusDto } from './dto/update-pharmacy-status.dto';
import { PharmacyService } from './pharmacy.service';
import { CreatePharmacistDto } from './dto/create-pharmacist.dto';
import  {CreatePharmacyAdminDto} from '../pharmacy/dto/create-Pharmacy-admin.dto';

import {UsersService} from '../users/users.service';


interface AuthenticatedRequest {
  auth?: {
    user: {
      id: string;
      role?: string;
    };
  };
}

@Controller('pharmacy')
@UseGuards(BetterAuthGuard)
export class PharmacyController {
  constructor(
    private readonly pharmacyService: PharmacyService,
  private readonly usersService: UsersService,
  ) {}

  private getActor(request: AuthenticatedRequest) {
    const user = request.auth?.user;

    if (!user?.id) {
      throw new UnauthorizedException(
        'Authentication is required.',
      );
    }

    return {
      id: user.id,
      role: user.role ?? '',
    };
  }

  @Post()
  create(
    @Body() dto: CreatePharmacyDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = this.getActor(request);

    if (actor.role !== 'PHARMACY_ADMIN') {
      throw new ForbiddenException(
        'Only a Pharmacy Admin can register a pharmacy.',
      );
    }

    return this.pharmacyService.create(dto, actor.id);
  }

  @Get()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.pharmacyService.findAll(
      this.getActor(request),
    );
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.pharmacyService.findOne(
      id,
      this.getActor(request),
    );
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePharmacyDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.pharmacyService.update(
      id,
      dto,
      this.getActor(request),
    );
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdatePharmacyStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.pharmacyService.updateStatus(
      id,
      dto,
      this.getActor(request),
    );
  }
// Only SUPER_ADMIN can create Pharmacy Admin accounts.
@Post('pharmacy-admin')
createPharmacyAdmin(
  @Body() dto: CreatePharmacyAdminDto,
  @Req() req: AuthenticatedRequest,
) {
  const actor = this.getActor(req);

  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenException(
      'Only super administrators can create Pharmacy Admin accounts.',
    );
  }

  return this.usersService.createPharmacyAdmin(dto);
}

@Post(':id/pharmacists')
createPharmacist(
  @Param('id') pharmacyId: string,
  @Body() dto: CreatePharmacistDto,
  @Req() request: AuthenticatedRequest,
) {
  return this.pharmacyService.createPharmacist(
    pharmacyId,
    dto,
    this.getActor(request),
  );
}

}
