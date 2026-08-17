import { Module, forwardRef } from '@nestjs/common';

import { AuthModule } from '~/modules/auth/auth.module';
import { GetEstablishmentOwnerMeUseCase } from '~/modules/establishment-owners/application/get-establishment-owner-me.use-case';
import { PatchEstablishmentOwnerMeUseCase } from '~/modules/establishment-owners/application/patch-establishment-owner-me.use-case';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { DrizzleEstablishmentOwnerRepository } from '~/modules/establishment-owners/infra/drizzle-establishment-owner.repository';
import { EstablishmentOwnerPortalController } from '~/modules/establishment-owners/infra/establishment-owner-portal.controller';

@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [EstablishmentOwnerPortalController],
  providers: [
    GetEstablishmentOwnerMeUseCase,
    PatchEstablishmentOwnerMeUseCase,
    {
      provide: EstablishmentOwnerRepository,
      useClass: DrizzleEstablishmentOwnerRepository,
    },
  ],
  exports: [EstablishmentOwnerRepository],
})
export class EstablishmentOwnersModule {}

