import {
  Body,
  ConflictException,
  Controller,
  Delete,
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import { CreateTaxonomyAttributeUseCase } from '~/modules/discovery/application/create-taxonomy-attribute.use-case';
import { CreateTaxonomyCategoryUseCase } from '~/modules/discovery/application/create-taxonomy-category.use-case';
import { CreateTaxonomySynonymUseCase } from '~/modules/discovery/application/create-taxonomy-synonym.use-case';
import { DeleteTaxonomyCategoryUseCase } from '~/modules/discovery/application/delete-taxonomy-category.use-case';
import { DeleteTaxonomySynonymUseCase } from '~/modules/discovery/application/delete-taxonomy-synonym.use-case';
import { ListTaxonomyAttributesUseCase } from '~/modules/discovery/application/list-taxonomy-attributes.use-case';
import { ListTaxonomyCategoriesUseCase } from '~/modules/discovery/application/list-taxonomy-categories.use-case';
import { ListTaxonomySynonymsUseCase } from '~/modules/discovery/application/list-taxonomy-synonyms.use-case';
import { SetAttributeCategoriesUseCase } from '~/modules/discovery/application/set-attribute-categories.use-case';
import { ToggleTaxonomyAttributeStatusUseCase } from '~/modules/discovery/application/toggle-taxonomy-attribute-status.use-case';
import { ToggleTaxonomyCategoryStatusUseCase } from '~/modules/discovery/application/toggle-taxonomy-category-status.use-case';
import { UpdateTaxonomyAttributeUseCase } from '~/modules/discovery/application/update-taxonomy-attribute.use-case';
import { UpdateTaxonomyCategoryUseCase } from '~/modules/discovery/application/update-taxonomy-category.use-case';
import {
  DISCOVERY_TAXONOMY_CYCLE_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
  DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

import {
  CreateTaxonomyAttributeBodyDto,
  CreateTaxonomyCategoryBodyDto,
  CreateTaxonomySynonymBodyDto,
  ListTaxonomyAttributesQueryDto,
  ListTaxonomyCategoriesQueryDto,
  ListTaxonomySynonymsQueryDto,
  SetAttributeCategoriesBodyDto,
  ToggleTaxonomyAttributeStatusBodyDto,
  ToggleTaxonomyCategoryStatusBodyDto,
  UpdateTaxonomyAttributeBodyDto,
  UpdateTaxonomyCategoryBodyDto,
} from './taxonomy-admin.dto';

@ApiTags('discovery-taxonomy-admin')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/admin/discovery/taxonomy')
export class TaxonomyAdminController {
  constructor(
    private readonly listTaxonomyCategoriesUseCase: ListTaxonomyCategoriesUseCase,
    private readonly createTaxonomyCategoryUseCase: CreateTaxonomyCategoryUseCase,
    private readonly updateTaxonomyCategoryUseCase: UpdateTaxonomyCategoryUseCase,
    private readonly toggleTaxonomyCategoryStatusUseCase: ToggleTaxonomyCategoryStatusUseCase,
    private readonly deleteTaxonomyCategoryUseCase: DeleteTaxonomyCategoryUseCase,
    private readonly listTaxonomyAttributesUseCase: ListTaxonomyAttributesUseCase,
    private readonly createTaxonomyAttributeUseCase: CreateTaxonomyAttributeUseCase,
    private readonly updateTaxonomyAttributeUseCase: UpdateTaxonomyAttributeUseCase,
    private readonly toggleTaxonomyAttributeStatusUseCase: ToggleTaxonomyAttributeStatusUseCase,
    private readonly setAttributeCategoriesUseCase: SetAttributeCategoriesUseCase,
    private readonly listTaxonomySynonymsUseCase: ListTaxonomySynonymsUseCase,
    private readonly createTaxonomySynonymUseCase: CreateTaxonomySynonymUseCase,
    private readonly deleteTaxonomySynonymUseCase: DeleteTaxonomySynonymUseCase,
  ) {}

  @Get('categories')
  listCategories(@Query() query: ListTaxonomyCategoriesQueryDto) {
    return this.listTaxonomyCategoriesUseCase.execute({
      page: query.page,
      limit: query.limit,
      search: query.search,
      isActive: query.isActive,
      level: query.level,
    });
  }

  @Post('categories')
  @HttpCode(HttpStatus.CREATED)
  async createCategory(@Body() body: CreateTaxonomyCategoryBodyDto) {
    const result = await this.createTaxonomyCategoryUseCase.execute({
      parentId: body.parentId ?? null,
      slug: body.slug,
      name: body.name,
      legacyEnum: body.legacyEnum,
      sortOrder: body.sortOrder,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.toHttpException(result.reason);
    }

    return { category: result.category, staleCount: result.staleCount };
  }

  @Patch('categories/:id')
  async updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateTaxonomyCategoryBodyDto,
  ) {
    const result = await this.updateTaxonomyCategoryUseCase.execute({
      id,
      parentId: body.parentId ?? null,
      slug: body.slug,
      name: body.name,
      legacyEnum: body.legacyEnum,
      sortOrder: body.sortOrder,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw this.toHttpException(result.reason);
    }

    return { category: result.category, staleCount: result.staleCount };
  }

  @Patch('categories/:id/status')
  async toggleCategoryStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ToggleTaxonomyCategoryStatusBodyDto,
  ) {
    const result = await this.toggleTaxonomyCategoryStatusUseCase.execute({
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return { category: result.category, staleCount: result.staleCount };
  }

  @Delete('categories/:id')
  async deleteCategory(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.deleteTaxonomyCategoryUseCase.execute({ id });

    if (!result.success) {
      throw this.toHttpException(result.reason);
    }

    return { staleCount: result.staleCount };
  }

  @Get('attributes')
  listAttributes(@Query() query: ListTaxonomyAttributesQueryDto) {
    return this.listTaxonomyAttributesUseCase.execute({
      page: query.page,
      limit: query.limit,
      search: query.search,
      isActive: query.isActive,
    });
  }

  @Post('attributes')
  @HttpCode(HttpStatus.CREATED)
  async createAttribute(@Body() body: CreateTaxonomyAttributeBodyDto) {
    const result = await this.createTaxonomyAttributeUseCase.execute(body);

    if (!result.success) {
      throw this.toHttpException(result.reason);
    }

    return { attribute: result.attribute, staleCount: result.staleCount };
  }

  @Patch('attributes/:id')
  async updateAttribute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateTaxonomyAttributeBodyDto,
  ) {
    const result = await this.updateTaxonomyAttributeUseCase.execute({
      id,
      ...body,
    });

    if (!result.success) {
      throw this.toHttpException(result.reason);
    }

    return { attribute: result.attribute, staleCount: result.staleCount };
  }

  @Patch('attributes/:id/status')
  async toggleAttributeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ToggleTaxonomyAttributeStatusBodyDto,
  ) {
    const result = await this.toggleTaxonomyAttributeStatusUseCase.execute({
      id,
      isActive: body.isActive,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return { attribute: result.attribute, staleCount: result.staleCount };
  }

  @Put('attributes/:id/categories')
  async setAttributeCategories(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetAttributeCategoriesBodyDto,
  ) {
    const result = await this.setAttributeCategoriesUseCase.execute({
      attributeId: id,
      categoryIds: body.categoryIds,
    });

    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return { staleCount: result.staleCount };
  }

  @Get('synonyms')
  listSynonyms(@Query() query: ListTaxonomySynonymsQueryDto) {
    return this.listTaxonomySynonymsUseCase.execute({
      page: query.page,
      limit: query.limit,
      search: query.search,
      kind: query.kind,
    });
  }

  @Post('synonyms')
  @HttpCode(HttpStatus.CREATED)
  async createSynonym(@Body() body: CreateTaxonomySynonymBodyDto) {
    const result = await this.createTaxonomySynonymUseCase.execute(body);

    if (!result.success) {
      throw this.toHttpException(result.reason);
    }

    return { synonym: result.synonym, staleCount: result.staleCount };
  }

  @Delete('synonyms/:id')
  async deleteSynonym(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.deleteTaxonomySynonymUseCase.execute({ id });

    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return { staleCount: result.staleCount };
  }

  private toHttpException(reason: string): ConflictException | NotFoundException {
    if (reason === DISCOVERY_TAXONOMY_NOT_FOUND_REASON) {
      return new NotFoundException({ reason });
    }

    if (
      reason === DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON ||
      reason === DISCOVERY_TAXONOMY_CYCLE_REASON ||
      reason === DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON ||
      reason === DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON
    ) {
      return new ConflictException({ reason });
    }

    return new ConflictException({ reason });
  }
}
