import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { LoginLockService } from '~/infra/redis/login-lock.service';
import { ChangePasswordUseCase } from '~/modules/auth/application/change-password.use-case';
import { GoogleLoginUseCase } from '~/modules/auth/application/google-login.use-case';
import { GoogleTokenVerifier } from '~/modules/auth/application/google-token-verifier.port';
import { LoginUseCase } from '~/modules/auth/application/login.use-case';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { EstablishmentOwnersModule } from '~/modules/establishment-owners/establishment-owners.module';
import { FranchiseesModule } from '~/modules/franchisees/franchisees.module';

import { AuthController } from './infra/auth.controller';
import { BcryptPasswordHasher } from './infra/bcrypt-password.hasher';
import { CompositeGoogleTokenVerifier } from './infra/composite-google-token.verifier';
import { DrizzleUserRepository } from './infra/drizzle-user.repository';
import { JwtStrategy } from './infra/jwt.strategy';
import { LocalStrategy } from './infra/local.strategy';

@Module({
  imports: [
    EstablishmentOwnersModule,
    forwardRef(() => FranchiseesModule),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: { expiresIn: '2h' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    LoginUseCase,
    GoogleLoginUseCase,
    ChangePasswordUseCase,
    LocalStrategy,
    JwtStrategy,
    LoginLockService,
    {
      provide: UserRepository,
      useClass: DrizzleUserRepository,
    },
    {
      provide: PasswordHasher,
      useClass: BcryptPasswordHasher,
    },
    {
      provide: GoogleTokenVerifier,
      useClass: CompositeGoogleTokenVerifier,
    },
  ],
  exports: [JwtModule, UserRepository, PasswordHasher],
})
export class AuthModule {}
