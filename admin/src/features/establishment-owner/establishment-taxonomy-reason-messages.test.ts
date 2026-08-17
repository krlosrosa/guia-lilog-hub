import { describe, expect, it } from 'vitest';

import { mapEstablishmentTaxonomyReasonToMessage } from '~/features/establishment-owner/establishment-taxonomy-reason-messages';
import {
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_INVALID_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
} from '~/features/establishment-owner/establishment.types';

describe('mapEstablishmentTaxonomyReasonToMessage', () => {
  it('maps taxonomy reason codes to PT-BR messages', () => {
    expect(
      mapEstablishmentTaxonomyReasonToMessage(
        ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
      ),
    ).toMatch(/cidade/i);
    expect(
      mapEstablishmentTaxonomyReasonToMessage(
        ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
      ),
    ).toMatch(/subcategoria/i);
    expect(
      mapEstablishmentTaxonomyReasonToMessage(
        ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
      ),
    ).toMatch(/atributos/i);
    expect(
      mapEstablishmentTaxonomyReasonToMessage(
        ESTABLISHMENT_CATEGORY_INVALID_REASON,
      ),
    ).toMatch(/inválida/i);
  });

  it('returns fallback message for unknown reason', () => {
    expect(mapEstablishmentTaxonomyReasonToMessage('UNKNOWN')).toMatch(
      /classificação/i,
    );
  });
});
