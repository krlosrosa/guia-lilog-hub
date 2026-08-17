import {
  Body,
  ConflictException,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import { Public } from '~/core/decorators/public.decorator';
import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { ChangePasswordUseCase } from '~/modules/auth/application/change-password.use-case';
import { GoogleLoginUseCase } from '~/modules/auth/application/google-login.use-case';
import {
  ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
  GOOGLE_TOKEN_INVALID_REASON,
  INVALID_CREDENTIALS_REASON,
  USER_NOT_FOUND_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import type { IUserAuthDto } from '~/modules/auth/domain/user.entity';

import {
  ChangePasswordBodyDto,
  GoogleLoginBodyDto,
  LoginBodyDto,
} from './auth.dto';

type RequestWithUser = Request & { user?: IUserAuthDto | AuthenticatedUser };

@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly jwtService: JwtService,
    private readonly changePasswordUseCase: ChangePasswordUseCase,
    private readonly googleLoginUseCase: GoogleLoginUseCase,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'prod' ? 5 : 100,
      ttl: 60_000,
    },
  })
  @UseGuards(AuthGuard('local'))
  login(@Req() request: RequestWithUser, @Body() _body: LoginBodyDto): {
    accessToken: string;
    user: IUserAuthDto;
  } {
    const user = request.user as IUserAuthDto | undefined;
    if (!user) {
      throw new UnauthorizedException({
        reason: INVALID_CREDENTIALS_REASON,
      });
    }

    return {
      accessToken: this.signAccessToken(user),
      user,
    };
  }

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'prod' ? 5 : 100,
      ttl: 60_000,
    },
  })
  async googleLogin(
    @Body() body: GoogleLoginBodyDto,
  ): Promise<{ accessToken: string; user: IUserAuthDto }> {
    const result = await this.googleLoginUseCase.execute({
      idToken: body.idToken,
    });

    if (!result.success) {
      if (result.reason === ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON) {
        throw new ConflictException({ reason: result.reason });
      }

      throw new UnauthorizedException({
        reason:
          result.reason === GOOGLE_TOKEN_INVALID_REASON
            ? GOOGLE_TOKEN_INVALID_REASON
            : INVALID_CREDENTIALS_REASON,
      });
    }

    return {
      accessToken: this.signAccessToken(result.user),
      user: result.user,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(): void {
    return undefined;
  }

  @Post('change-password')
  @RequireRoles('SUPER_ADMIN', 'FRANCHISEE')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Req() request: RequestWithUser,
    @Body() body: ChangePasswordBodyDto,
  ): Promise<{ user: IUserAuthDto }> {
    const authUser = request.user as AuthenticatedUser | undefined;
    if (!authUser?.sub) {
      throw new UnauthorizedException({
        reason: 'UNAUTHORIZED',
      });
    }

    const result = await this.changePasswordUseCase.execute({
      userId: authUser.sub,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });

    if (!result.success) {
      if (result.reason === USER_NOT_FOUND_REASON) {
        throw new UnauthorizedException({
          reason: USER_NOT_FOUND_REASON,
        });
      }
      throw new UnauthorizedException({
        reason: INVALID_CREDENTIALS_REASON,
      });
    }

    return { user: result.user };
  }

  private signAccessToken(user: IUserAuthDto): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }
}
