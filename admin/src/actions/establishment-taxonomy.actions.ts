'use server';

import { apiClient } from '~/lib/api-client';
import { assertEstablishmentOwner } from '~/lib/assert-role';

import type { EstablishmentTaxonomyOptions } from '~/features/establishment-owner/establishment.types';

export async function getEstablishmentTaxonomyOptions(
  establishmentId: string,
): Promise<EstablishmentTaxonomyOptions> {
  await assertEstablishmentOwner();

  return apiClient.get<EstablishmentTaxonomyOptions>(
    `/v1/establishments/${establishmentId}/taxonomy`,
  );
}
