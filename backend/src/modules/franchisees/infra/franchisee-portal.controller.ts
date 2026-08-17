import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Put,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { GetFranchiseeMeUseCase } from '~/modules/franchisees/application/get-franchisee-me.use-case';
import { GetFranchiseeWalletUseCase } from '~/modules/franchisees/application/get-franchisee-wallet.use-case';
import { UpdateFranchiseeWalletUseCase } from '~/modules/franchisees/application/update-franchisee-wallet.use-case';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_WALLET_DUPLICATE_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';

import { UpdateFranchiseeWalletBodyDto } from './franchisees.dto';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@ApiTags('franchisee-portal')
@ApiBearerAuth()
@RequireRoles('FRANCHISEE')
@Controller('v1/franchisee')
export class FranchiseePortalController {
  constructor(
    private readonly getFranchiseeMeUseCase: GetFranchiseeMeUseCase,
    private readonly getFranchiseeWalletUseCase: GetFranchiseeWalletUseCase,
    private readonly updateFranchiseeWalletUseCase: UpdateFranchiseeWalletUseCase,
  ) {}

  @Get('me')
  async me(@Req() request: RequestWithUser) {
    const authUser = request.user;
    if (!authUser?.sub) {
      throw new UnauthorizedException({
        reason: 'UNAUTHORIZED',
      });
    }

    const result = await this.getFranchiseeMeUseCase.execute({
      userId: authUser.sub,
    });

    if (!result.success) {
      throw new NotFoundException({
        reason: FRANCHISEE_NOT_FOUND_REASON,
      });
    }

    return result.profile;
  }

  @Get('wallet')
  async getWallet(@Req() request: RequestWithUser) {
    const authUser = request.user;
    if (!authUser?.sub) {
      throw new UnauthorizedException({
        reason: 'UNAUTHORIZED',
      });
    }

    const result = await this.getFranchiseeWalletUseCase.execute({
      userId: authUser.sub,
    });

    if (!result.success) {
      throw new NotFoundException({
        reason: FRANCHISEE_NOT_FOUND_REASON,
      });
    }

    return result.wallet;
  }

  @Put('wallet')
  async updateWallet(
    @Req() request: RequestWithUser,
    @Body() body: UpdateFranchiseeWalletBodyDto,
  ) {
    const authUser = request.user;
    if (!authUser?.sub) {
      throw new UnauthorizedException({
        reason: 'UNAUTHORIZED',
      });
    }

    const result = await this.updateFranchiseeWalletUseCase.execute({
      userId: authUser.sub,
      walletId: body.walletId,
    });

    if (!result.success) {
      if (result.reason === FRANCHISEE_WALLET_DUPLICATE_REASON) {
        throw new ConflictException({
          reason: FRANCHISEE_WALLET_DUPLICATE_REASON,
        });
      }

      throw new NotFoundException({
        reason: FRANCHISEE_NOT_FOUND_REASON,
      });
    }

    return result.wallet;
  }
}
