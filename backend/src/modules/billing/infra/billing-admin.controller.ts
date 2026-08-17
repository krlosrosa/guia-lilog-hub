import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import {
  CreateCatalogItemUseCase,
  ListCatalogItemsUseCase,
} from '~/modules/billing/application/use-cases/catalog-item.use-cases';
import { GetCityPriceUseCase } from '~/modules/billing/application/use-cases/get-city-price.use-case';
import { ListCityPricesUseCase } from '~/modules/billing/application/use-cases/list-city-prices.use-case';
import { ListWalletPendenciesUseCase } from '~/modules/billing/application/use-cases/list-wallet-pendencies.use-case';
import { SetCityPriceUseCase } from '~/modules/billing/application/use-cases/set-city-price.use-case';
import { UpdateCatalogItemUseCase } from '~/modules/billing/application/use-cases/update-catalog-item.use-case';
import {
  CATALOG_ITEM_NOT_FOUND_REASON,
  CITY_NOT_FOUND_REASON,
} from '~/modules/billing/domain/billing-reason-codes';

import {
  CreateCatalogItemBodyDto,
  ListCatalogItemsQueryDto,
  ListCityPricesQueryDto,
  SetCityPriceBodyDto,
  UpdateCatalogItemBodyDto,
} from './billing-admin.dto';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@ApiTags('billing-admin')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/billing')
export class BillingAdminController {
  constructor(
    private readonly getCityPriceUseCase: GetCityPriceUseCase,
    private readonly setCityPriceUseCase: SetCityPriceUseCase,
    private readonly listCityPricesUseCase: ListCityPricesUseCase,
    private readonly createCatalogItemUseCase: CreateCatalogItemUseCase,
    private readonly listCatalogItemsUseCase: ListCatalogItemsUseCase,
    private readonly updateCatalogItemUseCase: UpdateCatalogItemUseCase,
    private readonly listWalletPendenciesUseCase: ListWalletPendenciesUseCase,
  ) {}

  @Get('cities/prices')
  listCityPrices(@Query() query: ListCityPricesQueryDto) {
    return this.listCityPricesUseCase.execute(query);
  }

  @Get('cities/:cityId/price')
  async getCityPrice(@Param('cityId', ParseUUIDPipe) cityId: string) {
    const result = await this.getCityPriceUseCase.execute({ cityId });

    if (!result.success) {
      throw new NotFoundException({ reason: CITY_NOT_FOUND_REASON });
    }

    return { cityPrice: result.cityPrice };
  }

  @Put('cities/:cityId/price')
  async setCityPrice(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Body() body: SetCityPriceBodyDto,
  ) {
    const result = await this.setCityPriceUseCase.execute({
      cityId,
      monthlyPrice: body.monthlyPrice,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: CITY_NOT_FOUND_REASON });
    }

    return { cityPrice: result.cityPrice };
  }

  @Get('catalog')
  @RequireRoles('SUPER_ADMIN', 'ESTABLISHMENT_OWNER')
  listCatalog(
    @Req() request: RequestWithUser,
    @Query() query: ListCatalogItemsQueryDto,
  ) {
    const isOwner = request.user?.role === 'ESTABLISHMENT_OWNER';

    return this.listCatalogItemsUseCase.execute({
      page: query.page,
      limit: query.limit,
      type: query.type,
      isActive: isOwner ? true : query.isActive,
    });
  }

  @Post('catalog')
  @HttpCode(HttpStatus.CREATED)
  async createCatalogItem(@Body() body: CreateCatalogItemBodyDto) {
    const catalogItem = await this.createCatalogItemUseCase.execute(body);
    return { catalogItem };
  }

  @Patch('catalog/:id')
  async updateCatalogItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCatalogItemBodyDto,
  ) {
    const result = await this.updateCatalogItemUseCase.execute({
      id,
      ...body,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: CATALOG_ITEM_NOT_FOUND_REASON });
    }

    return { catalogItem: result.catalogItem };
  }

  @Get('pendencies/wallets')
  listWalletPendencies() {
    return this.listWalletPendenciesUseCase.execute();
  }
}
