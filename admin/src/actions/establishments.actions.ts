'use server';

import { revalidatePath } from 'next/cache';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertEstablishmentOwner } from '~/lib/assert-role';

import { establishmentNameFormSchema } from '~/features/establishment-owner/establishment-name-form.schema';
import { establishmentIdentityFormSchema } from '~/features/establishment-owner/establishment-tabs/tab-identity.schema';
import { parseEstablishmentProfileFormData } from '~/features/establishment-owner/establishment-tabs/tab-profile.schema';
import { establishmentContactFormSchema } from '~/features/establishment-owner/establishment-tabs/tab-contact.schema';
import { getEstablishmentTaxonomyOptions } from '~/actions/establishment-taxonomy.actions';
import { mapEstablishmentTaxonomyReasonToMessage } from '~/features/establishment-owner/establishment-taxonomy-reason-messages';
import {
  PROFILE_PHONE_REQUIRED_REASON,
  ESTABLISHMENT_SLUG_DUPLICATE_REASON,
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_INVALID_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
  type BusinessHours,
  type EstablishmentDetailDto,
  type EstablishmentDto,
  type EstablishmentPhotoDto,
  type ListEstablishmentsParams,
  type PaginatedEstablishments,
} from '~/features/establishment-owner/establishment.types';
import type { MediaUploadKind } from '~/features/establishment-owner/media/image-upload.validation';

const ESTABLISHMENTS_PATH = '/estabelecimentos';

const SLUG_DUPLICATE_MESSAGE =
  'Este endereço na web já está em uso nesta cidade. Escolha outro slug.';

function mapProfileFailure(reason: string | undefined): string {
  if (
    reason === ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON ||
    reason === ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON ||
    reason === ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON ||
    reason === ESTABLISHMENT_CATEGORY_INVALID_REASON
  ) {
    return mapEstablishmentTaxonomyReasonToMessage(reason);
  }

  return 'Não foi possível salvar o perfil do estabelecimento.';
}

function mapEstablishmentDetail(
  establishment: EstablishmentDetailDto & { photos?: EstablishmentPhotoDto[] },
): EstablishmentDetailDto {
  return {
    ...establishment,
    coverPhotoKey: establishment.coverPhotoKey ?? null,
    logoKey: establishment.logoKey ?? null,
    businessHours: establishment.businessHours ?? null,
    whatsapp: establishment.whatsapp ?? null,
    email: establishment.email ?? null,
    instagramOrSite: establishment.instagramOrSite ?? null,
    photos: establishment.photos ?? [],
  };
}

function revalidateEstablishmentPaths(establishmentId: string): void {
  revalidatePath(`${ESTABLISHMENTS_PATH}/${establishmentId}`);
  revalidateOwnerJourneyPaths();
}

const OWNER_JOURNEY_PATHS = [
  '/completar-perfil',
  '/onboarding',
  ESTABLISHMENTS_PATH,
] as const;

function revalidateOwnerJourneyPaths(): void {
  for (const path of OWNER_JOURNEY_PATHS) {
    revalidatePath(path);
  }
}

function buildListQuery(params: ListEstablishmentsParams): string {
  const searchParams = new URLSearchParams();
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  return searchParams.toString();
}

export async function listEstablishments(
  params: ListEstablishmentsParams = {},
): Promise<PaginatedEstablishments> {
  await assertEstablishmentOwner();
  const query = buildListQuery(params);
  return apiClient.get<PaginatedEstablishments>(`/v1/establishments?${query}`);
}

export async function createEstablishment(input: {
  name: string;
}): Promise<ActionResult<EstablishmentDto>> {
  await assertEstablishmentOwner();
  const result = await apiMutateJson<{ establishment: EstablishmentDto }>(
    '/v1/establishments',
    'POST',
    { name: input.name },
  );

  if (!result.ok) {
    if (result.payload.reason === PROFILE_PHONE_REQUIRED_REASON) {
      return actionFailure(
        'Complete seu perfil com um telefone antes de cadastrar um estabelecimento.',
        {
          reason: PROFILE_PHONE_REQUIRED_REASON,
          statusCode: result.status,
        },
      );
    }

    return actionFailure('Não foi possível criar o estabelecimento.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateOwnerJourneyPaths();
  return { ok: true, data: result.data.establishment };
}

export async function createEstablishmentAction(
  _prev: ActionResult<EstablishmentDto> | null,
  formData: FormData,
): Promise<ActionResult<EstablishmentDto>> {
  const parsed = establishmentNameFormSchema.safeParse({
    name: formData.get('name') ?? '',
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return actionFailure(firstIssue?.message ?? 'Verifique os campos do formulário.');
  }

  return createEstablishment(parsed.data);
}

export async function getEstablishment(
  id: string,
): Promise<EstablishmentDetailDto | null> {
  await assertEstablishmentOwner();

  try {
    const response = await apiClient.get<{ establishment: EstablishmentDetailDto }>(
      `/v1/establishments/${id}`,
    );
    return mapEstablishmentDetail(response.establishment);
  } catch {
    return null;
  }
}

export async function patchEstablishmentIdentity(input: {
  establishmentId: string;
  name: string;
  slug?: string;
  description: string | null;
}): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const body: {
    name: string;
    slug?: string;
    description: string | null;
  } = {
    name: input.name,
    description: input.description,
  };

  if (input.slug !== undefined) {
    body.slug = input.slug;
  }

  const result = await apiMutateJson<{ establishment: EstablishmentDetailDto }>(
    `/v1/establishments/${input.establishmentId}/identity`,
    'PATCH',
    body,
  );

  if (!result.ok) {
    if (result.payload.reason === ESTABLISHMENT_SLUG_DUPLICATE_REASON) {
      return actionFailure(SLUG_DUPLICATE_MESSAGE, {
        reason: ESTABLISHMENT_SLUG_DUPLICATE_REASON,
        statusCode: result.status,
      });
    }

    return actionFailure('Não foi possível salvar a identidade do estabelecimento.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: mapEstablishmentDetail(result.data.establishment) };
}

export async function patchEstablishmentIdentityAction(
  establishmentId: string,
  _prev: ActionResult<EstablishmentDetailDto> | null,
  formData: FormData,
): Promise<ActionResult<EstablishmentDetailDto>> {
  const parsed = establishmentIdentityFormSchema.safeParse({
    name: formData.get('name') ?? '',
    slug: formData.get('slug') ?? '',
    description: formData.get('description') ?? '',
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return actionFailure(firstIssue?.message ?? 'Verifique os campos do formulário.');
  }

  return patchEstablishmentIdentity({
    establishmentId,
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
  });
}

export async function patchEstablishmentProfile(input: {
  establishmentId: string;
  categoryId: string;
  subcategoryId: string | null;
  attributeIds: string[];
  cep: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  lat?: number;
  lng?: number;
  locationCleared?: boolean;
  addressCity?: string;
  addressState?: string;
}): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const address: {
    cep: string;
    street: string;
    number: string;
    complement: string | null;
    neighborhood: string;
    lat?: number;
    lng?: number;
    locationCleared?: boolean;
    city?: string;
    state?: string;
  } = {
    cep: input.cep,
    street: input.street,
    number: input.number,
    complement: input.complement,
    neighborhood: input.neighborhood,
    city: input.addressCity,
    state: input.addressState,
  };

  if (input.locationCleared) {
    address.locationCleared = true;
  } else if (input.lat != null && input.lng != null) {
    address.lat = input.lat;
    address.lng = input.lng;
  }

  const result = await apiMutateJson<{ establishment: EstablishmentDetailDto }>(
    `/v1/establishments/${input.establishmentId}/profile`,
    'PATCH',
    {
      categoryId: input.categoryId,
      subcategoryId: input.subcategoryId,
      attributeIds: input.attributeIds,
      address,
    },
  );

  if (!result.ok) {
    return actionFailure(mapProfileFailure(result.payload.reason), {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: mapEstablishmentDetail(result.data.establishment) };
}

export async function patchEstablishmentProfileAction(
  establishmentId: string,
  _prev: ActionResult<EstablishmentDetailDto> | null,
  formData: FormData,
): Promise<ActionResult<EstablishmentDetailDto>> {
  let taxonomyOptions = null;

  try {
    taxonomyOptions = await getEstablishmentTaxonomyOptions(establishmentId);
  } catch {
    taxonomyOptions = null;
  }

  const parsed = parseEstablishmentProfileFormData(formData, taxonomyOptions);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return actionFailure(firstIssue?.message ?? 'Verifique os campos do formulário.');
  }

  return patchEstablishmentProfile({
    establishmentId,
    categoryId: parsed.data.categoryId,
    subcategoryId: parsed.data.subcategoryId,
    attributeIds: parsed.data.attributeIds,
    cep: parsed.data.cep,
    street: parsed.data.street,
    number: parsed.data.number,
    complement: parsed.data.complement,
    neighborhood: parsed.data.neighborhood,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    locationCleared: parsed.data.locationCleared,
    addressCity: parsed.data.addressCity,
    addressState: parsed.data.addressState,
  });
}

export type PresignMediaResult = {
  uploadUrl: string;
  storageKey: string;
  expiresAt: string;
};

export async function presignEstablishmentMedia(input: {
  establishmentId: string;
  kind: MediaUploadKind;
  contentType: string;
}): Promise<ActionResult<PresignMediaResult>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<PresignMediaResult>(
    `/v1/establishments/${input.establishmentId}/media/presign`,
    'POST',
    {
      kind: input.kind,
      contentType: input.contentType,
    },
  );

  if (!result.ok) {
    return actionFailure('Não foi possível preparar o upload da imagem.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  return { ok: true, data: result.data };
}

export async function confirmEstablishmentCover(input: {
  establishmentId: string;
  storageKey: string;
}): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<{ establishment: EstablishmentDetailDto }>(
    `/v1/establishments/${input.establishmentId}/media/cover`,
    'PUT',
    { storageKey: input.storageKey },
  );

  if (!result.ok) {
    return actionFailure('Não foi possível salvar a foto de capa.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: mapEstablishmentDetail(result.data.establishment) };
}

export async function confirmEstablishmentLogo(input: {
  establishmentId: string;
  storageKey: string;
}): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<{ establishment: EstablishmentDetailDto }>(
    `/v1/establishments/${input.establishmentId}/media/logo`,
    'PUT',
    { storageKey: input.storageKey },
  );

  if (!result.ok) {
    return actionFailure('Não foi possível salvar o logo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: mapEstablishmentDetail(result.data.establishment) };
}

export async function removeEstablishmentCover(
  establishmentId: string,
): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<void>(
    `/v1/establishments/${establishmentId}/media/cover`,
    'DELETE',
  );

  if (!result.ok) {
    return actionFailure('Não foi possível remover a foto de capa.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  const establishment = await getEstablishment(establishmentId);
  if (!establishment) {
    return actionFailure('Estabelecimento não encontrado após remover a capa.');
  }

  revalidateEstablishmentPaths(establishmentId);
  return { ok: true, data: establishment };
}

export async function removeEstablishmentLogo(
  establishmentId: string,
): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<void>(
    `/v1/establishments/${establishmentId}/media/logo`,
    'DELETE',
  );

  if (!result.ok) {
    return actionFailure('Não foi possível remover o logo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  const establishment = await getEstablishment(establishmentId);
  if (!establishment) {
    return actionFailure('Estabelecimento não encontrado após remover o logo.');
  }

  revalidateEstablishmentPaths(establishmentId);
  return { ok: true, data: establishment };
}

export async function addEstablishmentGalleryPhoto(input: {
  establishmentId: string;
  storageKey: string;
}): Promise<ActionResult<EstablishmentPhotoDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<{ photo: EstablishmentPhotoDto }>(
    `/v1/establishments/${input.establishmentId}/photos`,
    'POST',
    { storageKey: input.storageKey },
  );

  if (!result.ok) {
    if (result.payload.reason === 'MEDIA_QUOTA_EXCEEDED') {
      return actionFailure('A galeria aceita no máximo 10 fotos.', {
        reason: result.payload.reason,
        statusCode: result.status,
      });
    }

    return actionFailure('Não foi possível adicionar a foto à galeria.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: result.data.photo };
}

export async function removeEstablishmentGalleryPhoto(input: {
  establishmentId: string;
  photoId: string;
}): Promise<ActionResult<void>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<void>(
    `/v1/establishments/${input.establishmentId}/photos/${input.photoId}`,
    'DELETE',
  );

  if (!result.ok) {
    return actionFailure('Não foi possível remover a foto.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: undefined };
}

export async function patchEstablishmentHours(input: {
  establishmentId: string;
  businessHours: BusinessHours | null;
}): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<{ establishment: EstablishmentDetailDto }>(
    `/v1/establishments/${input.establishmentId}/hours`,
    'PATCH',
    { businessHours: input.businessHours },
  );

  if (!result.ok) {
    return actionFailure('Não foi possível salvar o horário de atendimento.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: mapEstablishmentDetail(result.data.establishment) };
}

export async function patchEstablishmentContact(input: {
  establishmentId: string;
  phone: string;
  whatsapp: string | null;
  email: string | null;
  instagramOrSite: string | null;
}): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<{ establishment: EstablishmentDetailDto }>(
    `/v1/establishments/${input.establishmentId}/contact`,
    'PATCH',
    {
      phone: input.phone,
      whatsapp: input.whatsapp,
      email: input.email,
      instagramOrSite: input.instagramOrSite,
    },
  );

  if (!result.ok) {
    return actionFailure('Não foi possível salvar os dados de contato.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: mapEstablishmentDetail(result.data.establishment) };
}

export async function patchEstablishmentContactAction(
  establishmentId: string,
  _prev: ActionResult<EstablishmentDetailDto> | null,
  formData: FormData,
): Promise<ActionResult<EstablishmentDetailDto>> {
  const parsed = establishmentContactFormSchema.safeParse({
    phone: formData.get('phone') ?? '',
    whatsapp: formData.get('whatsapp') ?? '',
    email: formData.get('email') ?? '',
    instagramOrSite: formData.get('instagramOrSite') ?? '',
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return actionFailure(firstIssue?.message ?? 'Verifique os campos do formulário.');
  }

  return patchEstablishmentContact({
    establishmentId,
    phone: parsed.data.phone,
    whatsapp: parsed.data.whatsapp,
    email: parsed.data.email,
    instagramOrSite: parsed.data.instagramOrSite,
  });
}

export async function toggleEstablishmentStatus(input: {
  establishmentId: string;
  isActive: boolean;
}): Promise<ActionResult<EstablishmentDetailDto>> {
  await assertEstablishmentOwner();

  const result = await apiMutateJson<{ establishment: EstablishmentDetailDto }>(
    `/v1/establishments/${input.establishmentId}/status`,
    'PATCH',
    { isActive: input.isActive },
  );

  if (!result.ok) {
    return actionFailure('Não foi possível alterar o status do estabelecimento.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateEstablishmentPaths(input.establishmentId);
  return { ok: true, data: mapEstablishmentDetail(result.data.establishment) };
}
