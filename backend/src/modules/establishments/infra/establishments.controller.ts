import {
  BadRequestException,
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
  Patch,
  Post,
  Put,
  Query,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { ESTABLISHMENT_OWNER_NOT_FOUND_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { AddEstablishmentGalleryPhotoUseCase } from '~/modules/establishments/application/add-establishment-gallery-photo.use-case';
import { ConfirmEstablishmentCoverUseCase } from '~/modules/establishments/application/confirm-establishment-cover.use-case';
import { ConfirmEstablishmentLogoUseCase } from '~/modules/establishments/application/confirm-establishment-logo.use-case';
import { CreateEstablishmentUseCase } from '~/modules/establishments/application/create-establishment.use-case';
import { GetEstablishmentTaxonomyOptionsUseCase } from '~/modules/establishments/application/get-establishment-taxonomy-options.use-case';
import { GetEstablishmentUseCase } from '~/modules/establishments/application/get-establishment.use-case';
import { ListEstablishmentsUseCase } from '~/modules/establishments/application/list-establishments.use-case';
import { PatchEstablishmentContactUseCase } from '~/modules/establishments/application/patch-establishment-contact.use-case';
import { PatchEstablishmentHoursUseCase } from '~/modules/establishments/application/patch-establishment-hours.use-case';
import { PatchEstablishmentIdentityUseCase } from '~/modules/establishments/application/patch-establishment-identity.use-case';
import { PatchEstablishmentProfileUseCase } from '~/modules/establishments/application/patch-establishment-profile.use-case';
import { PresignEstablishmentMediaUseCase } from '~/modules/establishments/application/presign-establishment-media.use-case';
import { RemoveEstablishmentGalleryPhotoUseCase } from '~/modules/establishments/application/remove-establishment-gallery-photo.use-case';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import { SuggestEstablishmentFieldUseCase } from '~/modules/establishments/application/suggest-establishment-field.use-case';
import { ToggleEstablishmentStatusUseCase } from '~/modules/establishments/application/toggle-establishment-status.use-case';
import type { BusinessHours } from '~/modules/establishments/domain/business-hours.vo';
import {
  AI_SUGGESTION_BILLING_REASON,
  AI_SUGGESTION_INVALID_OUTPUT_REASON,
  AI_SUGGESTION_PROMPT_REQUIRED_REASON,
  AI_SUGGESTION_UNAVAILABLE_REASON,
  BUSINESS_HOURS_INVALID_REASON,
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_INVALID_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
  ESTABLISHMENT_SLUG_DUPLICATE_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
  PROFILE_PHONE_REQUIRED_REASON,
  type EstablishmentFailureReason,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  CITY_CONTEXT_REQUEST_KEY,
  CityContextGuard,
} from '~/modules/establishments/infra/city-context.guard';
import {
  AddEstablishmentGalleryPhotoBodyDto,
  ConfirmEstablishmentMediaBodyDto,
  CreateEstablishmentBodyDto,
  ListEstablishmentsQueryDto,
  PatchEstablishmentContactBodyDto,
  PatchEstablishmentHoursBodyDto,
  PatchEstablishmentIdentityBodyDto,
  PatchEstablishmentProfileBodyDto,
  PresignEstablishmentMediaBodyDto,
  SuggestEstablishmentFieldBodyDto,
  ToggleEstablishmentStatusBodyDto,
} from '~/modules/establishments/infra/establishments.dto';
import {
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_KEY_FORBIDDEN_REASON,
  MEDIA_OBJECT_NOT_FOUND_REASON,
  MEDIA_QUOTA_EXCEEDED_REASON,
  MEDIA_TOO_LARGE_REASON,
  type MediaFailureReason,
} from '~/modules/media/domain/media-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

type RequestWithContext = Request & {
  user?: AuthenticatedUser;
  [CITY_CONTEXT_REQUEST_KEY]?: string;
};

const ESTABLISHMENT_CONFLICT_REASONS = new Set<string>([
  PROFILE_PHONE_REQUIRED_REASON,
  ESTABLISHMENT_SLUG_DUPLICATE_REASON,
  MEDIA_QUOTA_EXCEEDED_REASON,
]);

const ESTABLISHMENT_SERVICE_UNAVAILABLE_REASONS = new Set<string>([
  AI_SUGGESTION_UNAVAILABLE_REASON,
  AI_SUGGESTION_BILLING_REASON,
]);

const ESTABLISHMENT_BAD_REQUEST_REASONS = new Set<string>([
  ESTABLISHMENT_CATEGORY_INVALID_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  BUSINESS_HOURS_INVALID_REASON,
  AI_SUGGESTION_INVALID_OUTPUT_REASON,
  AI_SUGGESTION_PROMPT_REQUIRED_REASON,
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_TOO_LARGE_REASON,
  MEDIA_OBJECT_NOT_FOUND_REASON,
]);

@ApiTags('establishments')
@ApiBearerAuth()
@RequireRoles('ESTABLISHMENT_OWNER')
@UseGuards(CityContextGuard)
@Controller('v1/establishments')
export class EstablishmentsController {
  constructor(
    private readonly establishmentOwnerRepository: EstablishmentOwnerRepository,
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly mediaStorage: MediaStoragePort,
    private readonly createEstablishmentUseCase: CreateEstablishmentUseCase,
    private readonly listEstablishmentsUseCase: ListEstablishmentsUseCase,
    private readonly getEstablishmentUseCase: GetEstablishmentUseCase,
    private readonly getEstablishmentTaxonomyOptionsUseCase: GetEstablishmentTaxonomyOptionsUseCase,
    private readonly patchEstablishmentIdentityUseCase: PatchEstablishmentIdentityUseCase,
    private readonly patchEstablishmentProfileUseCase: PatchEstablishmentProfileUseCase,
    private readonly patchEstablishmentHoursUseCase: PatchEstablishmentHoursUseCase,
    private readonly patchEstablishmentContactUseCase: PatchEstablishmentContactUseCase,
    private readonly toggleEstablishmentStatusUseCase: ToggleEstablishmentStatusUseCase,
    private readonly presignEstablishmentMediaUseCase: PresignEstablishmentMediaUseCase,
    private readonly confirmEstablishmentCoverUseCase: ConfirmEstablishmentCoverUseCase,
    private readonly confirmEstablishmentLogoUseCase: ConfirmEstablishmentLogoUseCase,
    private readonly addEstablishmentGalleryPhotoUseCase: AddEstablishmentGalleryPhotoUseCase,
    private readonly removeEstablishmentGalleryPhotoUseCase: RemoveEstablishmentGalleryPhotoUseCase,
    private readonly suggestEstablishmentFieldUseCase: SuggestEstablishmentFieldUseCase,
  ) {}

  @Get()
  async list(
    @Req() request: RequestWithContext,
    @Query() query: ListEstablishmentsQueryDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    return this.listEstablishmentsUseCase.execute({
      ownerId,
      cityId,
      page: query.page,
      limit: query.limit,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Req() request: RequestWithContext,
    @Body() body: CreateEstablishmentBodyDto,
  ) {
    const authUser = this.requireAuthUser(request);
    const cityId = this.requireCityId(request);

    const result = await this.createEstablishmentUseCase.execute({
      userId: authUser.sub,
      cityId,
      name: body.name,
    });

    if (!result.success) {
      throw new ConflictException({ reason: result.reason });
    }

    return { establishment: result.establishment };
  }

  @Get(':id')
  async getById(@Req() request: RequestWithContext, @Param('id') id: string) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.getEstablishmentUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Patch(':id/identity')
  async patchIdentity(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: PatchEstablishmentIdentityBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.patchEstablishmentIdentityUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      name: body.name,
      slug: body.slug,
      description: body.description,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Get(':id/taxonomy')
  async getTaxonomyOptions(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.getEstablishmentTaxonomyOptionsUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return result.options;
  }

  @Patch(':id/profile')
  async patchProfile(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: PatchEstablishmentProfileBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.patchEstablishmentProfileUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      categoryId: body.categoryId,
      subcategoryId: body.subcategoryId,
      attributeIds: body.attributeIds,
      address: body.address
        ? {
            cep: body.address.cep,
            street: body.address.street,
            number: body.address.number,
            complement: body.address.complement,
            neighborhood: body.address.neighborhood,
            lat: body.address.lat,
            lng: body.address.lng,
            city: body.address.city,
            state: body.address.state,
            locationCleared: body.address.locationCleared,
          }
        : undefined,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Patch(':id/hours')
  async patchHours(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: PatchEstablishmentHoursBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.patchEstablishmentHoursUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      businessHours: body.businessHours as BusinessHours | null,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Post(':id/ai-suggestions')
  @HttpCode(HttpStatus.OK)
  async suggestField(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: SuggestEstablishmentFieldBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.suggestEstablishmentFieldUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      field: body.field,
      prompt: body.prompt,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return {
      field: result.field,
      suggestion: result.suggestion,
    };
  }

  @Patch(':id/contact')
  async patchContact(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: PatchEstablishmentContactBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.patchEstablishmentContactUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      phone: body.phone,
      whatsapp: body.whatsapp,
      email: body.email,
      instagramOrSite: body.instagramOrSite,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Patch(':id/status')
  async patchStatus(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: ToggleEstablishmentStatusBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.toggleEstablishmentStatusUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      isActive: body.isActive,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Post(':id/media/presign')
  async presignMedia(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: PresignEstablishmentMediaBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.presignEstablishmentMediaUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      kind: body.kind,
      contentType: body.contentType,
    });

    if (!result.success) {
      this.throwMediaOrEstablishmentFailure(result.reason);
    }

    return result.presign;
  }

  @Put(':id/media/cover')
  async confirmCover(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: ConfirmEstablishmentMediaBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.confirmEstablishmentCoverUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      storageKey: body.storageKey,
    });

    if (!result.success) {
      this.throwMediaOrEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Put(':id/media/logo')
  async confirmLogo(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: ConfirmEstablishmentMediaBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.confirmEstablishmentLogoUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      storageKey: body.storageKey,
    });

    if (!result.success) {
      this.throwMediaOrEstablishmentFailure(result.reason);
    }

    return { establishment: result.establishment };
  }

  @Delete(':id/media/cover')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeCover(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
  ): Promise<void> {
    await this.removeMediaKey(request, id, 'cover');
  }

  @Delete(':id/media/logo')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeLogo(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
  ): Promise<void> {
    await this.removeMediaKey(request, id, 'logo');
  }

  @Post(':id/photos')
  @HttpCode(HttpStatus.CREATED)
  async addPhoto(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Body() body: AddEstablishmentGalleryPhotoBodyDto,
  ) {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.addEstablishmentGalleryPhotoUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      storageKey: body.storageKey,
    });

    if (!result.success) {
      this.throwMediaOrEstablishmentFailure(result.reason);
    }

    return { photo: result.photo };
  }

  @Delete(':id/photos/:photoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePhoto(
    @Req() request: RequestWithContext,
    @Param('id') id: string,
    @Param('photoId') photoId: string,
  ): Promise<void> {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const result = await this.removeEstablishmentGalleryPhotoUseCase.execute({
      ownerId,
      cityId,
      establishmentId: id,
      photoId,
    });

    if (!result.success) {
      this.throwEstablishmentFailure(result.reason);
    }
  }

  private async resolveTenantContext(
    request: RequestWithContext,
  ): Promise<{ ownerId: string; cityId: string }> {
    const authUser = this.requireAuthUser(request);
    const cityId = this.requireCityId(request);

    const owner = await this.establishmentOwnerRepository.findByUserId(
      authUser.sub,
    );

    if (!owner) {
      throw new NotFoundException({
        reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
      });
    }

    return { ownerId: owner.id, cityId };
  }

  private requireAuthUser(request: RequestWithContext): AuthenticatedUser {
    if (!request.user?.sub) {
      throw new UnauthorizedException({ reason: 'UNAUTHORIZED' });
    }

    return request.user;
  }

  private requireCityId(request: RequestWithContext): string {
    const cityId = request[CITY_CONTEXT_REQUEST_KEY];

    if (!cityId) {
      throw new BadRequestException({
        reason: 'CITY_CONTEXT_REQUIRED',
        header: CITY_CONTEXT_HEADER,
      });
    }

    return cityId;
  }

  private async removeMediaKey(
    request: RequestWithContext,
    establishmentId: string,
    kind: 'cover' | 'logo',
  ): Promise<void> {
    const { ownerId, cityId } = await this.resolveTenantContext(request);

    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      { ownerId, cityId, establishmentId },
    );

    if (!resolved.success) {
      this.throwEstablishmentFailure(resolved.reason);
    }

    const previousKey =
      kind === 'cover'
        ? resolved.establishment.coverPhotoKey
        : resolved.establishment.logoKey;

    if (kind === 'cover') {
      resolved.establishment.setCoverPhotoKey(null);
    } else {
      resolved.establishment.setLogoKey(null);
    }

    await this.establishmentRepository.save(resolved.establishment);

    if (previousKey) {
      await this.mediaStorage.deleteObject(previousKey);
    }
  }

  private throwEstablishmentFailure(reason: EstablishmentFailureReason): never {
    if (reason === ESTABLISHMENT_NOT_FOUND_REASON) {
      throw new NotFoundException({ reason });
    }

    if (reason === ESTABLISHMENT_FORBIDDEN_REASON) {
      throw new ForbiddenException({ reason });
    }

    if (ESTABLISHMENT_CONFLICT_REASONS.has(reason)) {
      throw new ConflictException({ reason });
    }

    if (ESTABLISHMENT_BAD_REQUEST_REASONS.has(reason)) {
      throw new BadRequestException({ reason });
    }

    if (ESTABLISHMENT_SERVICE_UNAVAILABLE_REASONS.has(reason)) {
      throw new ServiceUnavailableException({ reason });
    }

    throw new BadRequestException({ reason });
  }

  private throwMediaOrEstablishmentFailure(
    reason: EstablishmentFailureReason | MediaFailureReason,
  ): never {
    if (
      reason === ESTABLISHMENT_NOT_FOUND_REASON ||
      reason === ESTABLISHMENT_FORBIDDEN_REASON ||
      ESTABLISHMENT_CONFLICT_REASONS.has(reason) ||
      ESTABLISHMENT_BAD_REQUEST_REASONS.has(reason)
    ) {
      this.throwEstablishmentFailure(reason as EstablishmentFailureReason);
    }

    if (reason === MEDIA_KEY_FORBIDDEN_REASON) {
      throw new ForbiddenException({ reason });
    }

    throw new BadRequestException({ reason });
  }
}
