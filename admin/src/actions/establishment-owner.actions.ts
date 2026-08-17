'use server';

import { revalidatePath } from 'next/cache';
import { cache } from 'react';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertEstablishmentOwner } from '~/lib/assert-role';

import {
  ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
  type EstablishmentOwnerMeDto,
} from '~/features/establishment-owner/establishment-owner.types';
import type { PaginatedEstablishments } from '~/features/establishment-owner/establishment.types';
import { establishmentOwnerProfileFormSchema } from '~/features/establishment-owner/establishment-owner-profile-form.schema';

const OWNER_JOURNEY_PATHS = [
  '/completar-perfil',
  '/onboarding',
  '/estabelecimentos',
] as const;

function revalidateOwnerJourneyPaths(): void {
  for (const path of OWNER_JOURNEY_PATHS) {
    revalidatePath(path);
  }
}

export const getEstablishmentOwnerMe = cache(
  async (): Promise<EstablishmentOwnerMeDto> => {
    await assertEstablishmentOwner();
    return apiClient.get<EstablishmentOwnerMeDto>('/v1/establishment-owner/me');
  },
);

export async function countOwnerEstablishments(): Promise<number> {
  await assertEstablishmentOwner();
  const result = await apiClient.get<PaginatedEstablishments>(
    '/v1/establishments?limit=1',
  );
  return result.meta.total;
}

export async function patchEstablishmentOwnerMe(input: {
  phone: string;
}): Promise<ActionResult<EstablishmentOwnerMeDto>> {
  await assertEstablishmentOwner();
  const result = await apiMutateJson<EstablishmentOwnerMeDto>(
    '/v1/establishment-owner/me',
    'PATCH',
    { phone: input.phone },
  );

  if (!result.ok) {
    if (result.payload.reason === ESTABLISHMENT_OWNER_NOT_FOUND_REASON) {
      return actionFailure('Perfil de dono não encontrado.', {
        reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON,
        statusCode: result.status,
      });
    }
    return actionFailure('Não foi possível salvar o telefone.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  revalidateOwnerJourneyPaths();
  return { ok: true, data: result.data };
}

export async function patchEstablishmentOwnerMeAction(
  _prev: ActionResult<EstablishmentOwnerMeDto> | null,
  formData: FormData,
): Promise<ActionResult<EstablishmentOwnerMeDto>> {
  const parsed = establishmentOwnerProfileFormSchema.safeParse({
    phone: formData.get('phone') ?? '',
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return actionFailure(firstIssue?.message ?? 'Verifique os campos do formulário.');
  }

  return patchEstablishmentOwnerMe(parsed.data);
}
