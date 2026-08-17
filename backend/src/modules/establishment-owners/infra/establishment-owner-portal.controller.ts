import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Patch,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { GetEstablishmentOwnerMeUseCase } from '~/modules/establishment-owners/application/get-establishment-owner-me.use-case';
import { PatchEstablishmentOwnerMeUseCase } from '~/modules/establishment-owners/application/patch-establishment-owner-me.use-case';
import { ESTABLISHMENT_OWNER_NOT_FOUND_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { PatchEstablishmentOwnerMeBodyDto } from '~/modules/establishment-owners/infra/establishment-owner.dto';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@ApiTags('establishment-owner-portal')
@ApiBearerAuth()
@RequireRoles('ESTABLISHMENT_OWNER')
@Controller('v1/establishment-owner')
export class EstablishmentOwnerPortalController {
  constructor(
    private readonly getEstablishmentOwnerMeUseCase: GetEstablishmentOwnerMeUseCase,
    private readonly patchEstablishmentOwnerMeUseCase: PatchEstablishmentOwnerMeUseCase,
  ) {}

  @Get('me')
  async me(@Req() request: RequestWithUser) {
    const authUser = request.user;
    if (!authUser?.sub) {
      throw new UnauthorizedException({
        reason: 'UNAUTHORIZED',
      });
    }

    const result = await this.getEstablishmentOwnerMeUseCase.execute({
      userId: authUser.sub,
    });

    if (!result.success) {
      throw new NotFoundException({
        reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
      });
    }

    return result.profile;
  }

  @Patch('me')
  async patchMe(
    @Req() request: RequestWithUser,
    @Body() body: PatchEstablishmentOwnerMeBodyDto,
  ) {
    const authUser = request.user;
    if (!authUser?.sub) {
      throw new UnauthorizedException({
        reason: 'UNAUTHORIZED',
      });
    }

    const result = await this.patchEstablishmentOwnerMeUseCase.execute({
      userId: authUser.sub,
      phone: body.phone,
    });

    if (!result.success) {
      throw new NotFoundException({
        reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
      });
    }

    return result.profile;
  }
}
