import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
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
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { CreateCityTaxonomyAttributeUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-attribute.use-case';
import { CreateCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-category.use-case';
import { CreateCityTaxonomySynonymUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-synonym.use-case';
import { DeleteCityTaxonomyAttributeUseCase } from '~/modules/discovery/application/city-taxonomy/delete-city-taxonomy-attribute.use-case';
import { DeleteCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/delete-city-taxonomy-category.use-case';
import { DeleteCityTaxonomySynonymUseCase } from '~/modules/discovery/application/city-taxonomy/delete-city-taxonomy-synonym.use-case';
import { GetCityTaxonomyOverviewUseCase } from '~/modules/discovery/application/city-taxonomy/get-city-taxonomy-overview.use-case';
import { ListCityTaxonomyAttributesUseCase } from '~/modules/discovery/application/city-taxonomy/list-city-taxonomy-attributes.use-case';
import { ListCityTaxonomyCategoriesUseCase } from '~/modules/discovery/application/city-taxonomy/list-city-taxonomy-categories.use-case';
import { ListCityTaxonomySynonymsUseCase } from '~/modules/discovery/application/city-taxonomy/list-city-taxonomy-synonyms.use-case';
import { SetCityTaxonomyAttributeActivationUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-attribute-activation.use-case';
import { SetCityTaxonomyAttributeCategoriesUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-attribute-categories.use-case';
import { SetCityTaxonomyCategoryActivationUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-category-activation.use-case';
import { ToggleCityTaxonomyAttributeStatusUseCase } from '~/modules/discovery/application/city-taxonomy/toggle-city-taxonomy-attribute-status.use-case';
import { ToggleCityTaxonomyCategoryStatusUseCase } from '~/modules/discovery/application/city-taxonomy/toggle-city-taxonomy-category-status.use-case';
import { UpdateCityTaxonomyAttributeUseCase } from '~/modules/discovery/application/city-taxonomy/update-city-taxonomy-attribute.use-case';
import { UpdateCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/update-city-taxonomy-category.use-case';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
  DISCOVERY_TAXONOMY_CYCLE_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
  DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

import {
  AdminCreateCityTaxonomyAttributeBodyDto,
  AdminCreateCityTaxonomyCategoryBodyDto,
  AdminCreateCityTaxonomySynonymBodyDto,
  AdminListCityTaxonomyAttributesQueryDto,
  AdminListCityTaxonomyCategoriesQueryDto,
  AdminListCityTaxonomySynonymsQueryDto,
  AdminSetCityTaxonomyAttributeActivationBodyDto,
  AdminSetCityTaxonomyAttributeCategoriesBodyDto,
  AdminSetCityTaxonomyCategoryActivationBodyDto,
  AdminToggleCityTaxonomyAttributeStatusBodyDto,
  AdminToggleCityTaxonomyCategoryStatusBodyDto,
  AdminUpdateCityTaxonomyAttributeBodyDto,
  AdminUpdateCityTaxonomyCategoryBodyDto,
} from './dto/admin-city-taxonomy.dto';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@ApiTags('discovery-admin-city-taxonomy')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/admin/discovery/cities/:cityId/taxonomy')
export class AdminCityTaxonomyController {
  constructor(
    private readonly listCityTaxonomyCategoriesUseCase: ListCityTaxonomyCategoriesUseCase,
    private readonly getCityTaxonomyOverviewUseCase: GetCityTaxonomyOverviewUseCase,
    private readonly createCityTaxonomyCategoryUseCase: CreateCityTaxonomyCategoryUseCase,
    private readonly updateCityTaxonomyCategoryUseCase: UpdateCityTaxonomyCategoryUseCase,
    private readonly toggleCityTaxonomyCategoryStatusUseCase: ToggleCityTaxonomyCategoryStatusUseCase,
    private readonly deleteCityTaxonomyCategoryUseCase: DeleteCityTaxonomyCategoryUseCase,
    private readonly setCityTaxonomyCategoryActivationUseCase: SetCityTaxonomyCategoryActivationUseCase,
    private readonly listCityTaxonomyAttributesUseCase: ListCityTaxonomyAttributesUseCase,
    private readonly createCityTaxonomyAttributeUseCase: CreateCityTaxonomyAttributeUseCase,
    private readonly updateCityTaxonomyAttributeUseCase: UpdateCityTaxonomyAttributeUseCase,
    private readonly toggleCityTaxonomyAttributeStatusUseCase: ToggleCityTaxonomyAttributeStatusUseCase,
    private readonly deleteCityTaxonomyAttributeUseCase: DeleteCityTaxonomyAttributeUseCase,
    private readonly setCityTaxonomyAttributeActivationUseCase: SetCityTaxonomyAttributeActivationUseCase,
    private readonly setCityTaxonomyAttributeCategoriesUseCase: SetCityTaxonomyAttributeCategoriesUseCase,
    private readonly listCityTaxonomySynonymsUseCase: ListCityTaxonomySynonymsUseCase,
    private readonly createCityTaxonomySynonymUseCase: CreateCityTaxonomySynonymUseCase,
    private readonly deleteCityTaxonomySynonymUseCase: DeleteCityTaxonomySynonymUseCase,
  ) {}

  @Get('overview')
  async getOverview(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
  ) {
    const result = await this.getCityTaxonomyOverviewUseCase.execute({
      cityId,
      actor: this.toActor(request),
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { overview: result.overview };
  }

  @Get('categories')
  async listCategories(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Query() query: AdminListCityTaxonomyCategoriesQueryDto,
  ) {
    const result = await this.listCityTaxonomyCategoriesUseCase.execute({
      cityId,
      actor: this.toActor(request),
      page: query.page,
      limit: query.limit,
      search: query.search,
      isActive: query.isActive,
      level: query.level,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  @Post('categories')
  @HttpCode(HttpStatus.CREATED)
  async createCategory(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Body() body: AdminCreateCityTaxonomyCategoryBodyDto,
  ) {
    const result = await this.createCityTaxonomyCategoryUseCase.execute({
      cityId,
      actor: this.toActor(request),
      parentId: body.parentId ?? null,
      slug: body.slug,
      name: body.name,
      legacyEnum: body.legacyEnum,
      sortOrder: body.sortOrder,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { category: result.category, staleCount: result.staleCount };
  }

  @Patch('categories/:id')
  async updateCategory(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminUpdateCityTaxonomyCategoryBodyDto,
  ) {
    const result = await this.updateCityTaxonomyCategoryUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
      parentId: body.parentId ?? null,
      slug: body.slug,
      name: body.name,
      legacyEnum: body.legacyEnum,
      sortOrder: body.sortOrder,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { category: result.category, staleCount: result.staleCount };
  }

  @Patch('categories/:id/status')
  async toggleCategoryStatus(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminToggleCityTaxonomyCategoryStatusBodyDto,
  ) {
    const result = await this.toggleCityTaxonomyCategoryStatusUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { category: result.category, staleCount: result.staleCount };
  }

  @Delete('categories/:id')
  async deleteCategory(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const result = await this.deleteCityTaxonomyCategoryUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { staleCount: result.staleCount };
  }

  @Put('categories/:id/activation')
  async setCategoryActivation(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminSetCityTaxonomyCategoryActivationBodyDto,
  ) {
    const result = await this.setCityTaxonomyCategoryActivationUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { category: result.category, staleCount: result.staleCount };
  }

  @Get('attributes')
  async listAttributes(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Query() query: AdminListCityTaxonomyAttributesQueryDto,
  ) {
    const result = await this.listCityTaxonomyAttributesUseCase.execute({
      cityId,
      actor: this.toActor(request),
      page: query.page,
      limit: query.limit,
      search: query.search,
      isActive: query.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  @Post('attributes')
  @HttpCode(HttpStatus.CREATED)
  async createAttribute(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Body() body: AdminCreateCityTaxonomyAttributeBodyDto,
  ) {
    const result = await this.createCityTaxonomyAttributeUseCase.execute({
      cityId,
      actor: this.toActor(request),
      slug: body.slug,
      name: body.name,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { attribute: result.attribute, staleCount: result.staleCount };
  }

  @Patch('attributes/:id')
  async updateAttribute(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminUpdateCityTaxonomyAttributeBodyDto,
  ) {
    const result = await this.updateCityTaxonomyAttributeUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
      slug: body.slug,
      name: body.name,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { attribute: result.attribute, staleCount: result.staleCount };
  }

  @Patch('attributes/:id/status')
  async toggleAttributeStatus(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminToggleCityTaxonomyAttributeStatusBodyDto,
  ) {
    const result = await this.toggleCityTaxonomyAttributeStatusUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { attribute: result.attribute, staleCount: result.staleCount };
  }

  @Delete('attributes/:id')
  async deleteAttribute(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const result = await this.deleteCityTaxonomyAttributeUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { staleCount: result.staleCount };
  }

  @Put('attributes/:id/activation')
  async setAttributeActivation(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminSetCityTaxonomyAttributeActivationBodyDto,
  ) {
    const result = await this.setCityTaxonomyAttributeActivationUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { attribute: result.attribute, staleCount: result.staleCount };
  }

  @Put('attributes/:id/categories')
  async setAttributeCategories(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminSetCityTaxonomyAttributeCategoriesBodyDto,
  ) {
    const result = await this.setCityTaxonomyAttributeCategoriesUseCase.execute({
      cityId,
      actor: this.toActor(request),
      attributeId: id,
      categoryIds: body.categoryIds,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { staleCount: result.staleCount };
  }

  @Get('synonyms')
  async listSynonyms(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Query() query: AdminListCityTaxonomySynonymsQueryDto,
  ) {
    const result = await this.listCityTaxonomySynonymsUseCase.execute({
      cityId,
      actor: this.toActor(request),
      page: query.page,
      limit: query.limit,
      search: query.search,
      kind: query.kind,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return result.result;
  }

  @Post('synonyms')
  @HttpCode(HttpStatus.CREATED)
  async createSynonym(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Body() body: AdminCreateCityTaxonomySynonymBodyDto,
  ) {
    const result = await this.createCityTaxonomySynonymUseCase.execute({
      cityId,
      actor: this.toActor(request),
      kind: body.kind,
      targetId: body.targetId,
      term: body.term,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { synonym: result.synonym, staleCount: result.staleCount };
  }

  @Delete('synonyms/:id')
  async deleteSynonym(
    @Req() request: RequestWithUser,
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const result = await this.deleteCityTaxonomySynonymUseCase.execute({
      cityId,
      actor: this.toActor(request),
      id,
    });

    if (!result.success) {
      throw this.mapFailure(result.reason);
    }

    return { staleCount: result.staleCount };
  }

  private toActor(request: RequestWithUser): DiscoveryActor {
    const authUser = request.user;
    if (!authUser?.sub) {
      throw new UnauthorizedException({ reason: 'UNAUTHORIZED' });
    }

    if (authUser.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException({ reason: 'FORBIDDEN' });
    }

    return {
      userId: authUser.sub,
      role: 'SUPER_ADMIN',
    };
  }

  private mapFailure(
    reason: string,
  ): ForbiddenException | ConflictException | NotFoundException {
    if (reason === DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON) {
      return new ForbiddenException({ reason });
    }

    if (reason === DISCOVERY_TAXONOMY_NOT_FOUND_REASON) {
      return new NotFoundException({ reason });
    }

    if (
      reason === DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON ||
      reason === DISCOVERY_TAXONOMY_CYCLE_REASON ||
      reason === DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON ||
      reason === DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON ||
      reason === DISCOVERY_TAXONOMY_CROSS_CITY_REASON ||
      reason === DISCOVERY_TAXONOMY_LINK_SCOPE_REASON ||
      reason === DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON
    ) {
      return new ConflictException({ reason });
    }

    return new ConflictException({ reason });
  }
}
