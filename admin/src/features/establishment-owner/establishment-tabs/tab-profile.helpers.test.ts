import { describe, expect, it } from 'vitest';

import {
  buildAddressQuery,
  shouldUseCepCentroidFallback,
} from './tab-profile.helpers';

describe('tab-profile.helpers', () => {
  it('builds full address query with neighborhood when present', () => {
    expect(
      buildAddressQuery(
        '25040020',
        'Rua Frei Mauro Chagas',
        '120',
        'Vila Rosário',
        'Duque de Caxias',
        'RJ',
      ),
    ).toBe(
      'Rua Frei Mauro Chagas, 120, Vila Rosário, Duque de Caxias, RJ',
    );
  });

  it('builds street and neighborhood query before number is filled', () => {
    expect(
      buildAddressQuery(
        '25040020',
        'Rua Frei Mauro Chagas',
        '',
        'Vila Rosário',
        'Duque de Caxias',
        'RJ',
      ),
    ).toBe('Rua Frei Mauro Chagas, Vila Rosário, Duque de Caxias, RJ');
  });

  it('builds neighborhood query when only bairro is known', () => {
    expect(
      buildAddressQuery('', '', '', 'Vila Rosário', 'Duque de Caxias', 'RJ'),
    ).toBe('Vila Rosário, Duque de Caxias, RJ');
  });

  it('builds cep-based query when only CEP and city are known', () => {
    expect(
      buildAddressQuery('25040020', '', '', '', 'Duque de Caxias', 'RJ'),
    ).toBe('25040-020, Duque de Caxias, RJ');
  });

  it('returns undefined when only city is known', () => {
    expect(buildAddressQuery('', '', '', '', 'Duque de Caxias', 'RJ')).toBeUndefined();
  });

  it('skips cep centroid fallback when street context exists', () => {
    expect(
      shouldUseCepCentroidFallback('Rua Frei Mauro Chagas', 'Vila Rosário', ''),
    ).toBe(false);
  });

  it('allows cep centroid fallback only before address context exists', () => {
    expect(shouldUseCepCentroidFallback('', '', '')).toBe(true);
  });
});
