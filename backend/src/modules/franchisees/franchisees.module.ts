import { Module, forwardRef } from '@nestjs/common';

import { AuthModule } from '~/modules/auth/auth.module';
import { BillingModule } from '~/modules/billing/billing.module';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { DrizzleCityRepository } from '~/modules/cities/infra/drizzle-city.repository';
import { CreateFranchiseeUseCase } from '~/modules/franchisees/application/create-franchisee.use-case';
import { GetFranchiseeUseCase } from '~/modules/franchisees/application/get-franchisee.use-case';
import { LinkFranchiseeCityUseCase } from '~/modules/franchisees/application/link-franchisee-city.use-case';
import { ListFranchiseesUseCase } from '~/modules/franchisees/application/list-franchisees.use-case';
import { SwapFranchiseeCityUseCase } from '~/modules/franchisees/application/swap-franchisee-city.use-case';
import { ToggleFranchiseeStatusUseCase } from '~/modules/franchisees/application/toggle-franchisee-status.use-case';
import { UnlinkFranchiseeCityUseCase } from '~/modules/franchisees/application/unlink-franchisee-city.use-case';
import { UpdateFranchiseeUseCase } from '~/modules/franchisees/application/update-franchisee.use-case';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

import {
  FranchiseesFacade,
  FranchiseesFacadeImpl,
} from './application/facades/franchisees.facade';
import { GetFranchiseeMeUseCase } from './application/get-franchisee-me.use-case';
import { GetFranchiseeWalletUseCase } from './application/get-franchisee-wallet.use-case';
import { UpdateFranchiseeWalletUseCase } from './application/update-franchisee-wallet.use-case';
import { DrizzleFranchiseeRepository } from './infra/drizzle-franchisee.repository';
import { FranchiseePortalController } from './infra/franchisee-portal.controller';
import { FranchiseesController } from './infra/franchisees.controller';

@Module({
  imports: [forwardRef(() => AuthModule), forwardRef(() => BillingModule)],
  controllers: [FranchiseesController, FranchiseePortalController],
  providers: [
    ListFranchiseesUseCase,
    CreateFranchiseeUseCase,
    GetFranchiseeUseCase,
    GetFranchiseeMeUseCase,
    GetFranchiseeWalletUseCase,
    UpdateFranchiseeWalletUseCase,
    ToggleFranchiseeStatusUseCase,
    LinkFranchiseeCityUseCase,
    UnlinkFranchiseeCityUseCase,
    SwapFranchiseeCityUseCase,
    UpdateFranchiseeUseCase,
    {
      provide: FranchiseesFacade,
      useClass: FranchiseesFacadeImpl,
    },
    {
      provide: FranchiseeRepository,
      useClass: DrizzleFranchiseeRepository,
    },
    {
      provide: CityRepository,
      useClass: DrizzleCityRepository,
    },
  ],
  exports: [FranchiseeRepository, FranchiseesFacade],
})
export class FranchiseesModule {}
