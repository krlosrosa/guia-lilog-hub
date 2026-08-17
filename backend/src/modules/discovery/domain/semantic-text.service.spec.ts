import { createHash } from 'node:crypto';

import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';

describe('SemanticTextService', () => {
  const service = new SemanticTextService();

  it('produces identical content hash regardless of input order', () => {
    const first = service.buildCanonicalText({
      name: 'Barbearia do João',
      categoryName: 'Beleza',
      subcategoryName: 'Barbearia',
      services: ['corte masculino', 'barba'],
      specialties: ['degradê'],
      attributeNames: ['Wi-Fi'],
      synonyms: ['barbeiro', 'cortar cabelo'],
      neighborhood: 'Centro',
      cityName: 'Bauru',
    });

    const second = service.buildCanonicalText({
      name: 'Barbearia do João',
      categoryName: 'Beleza',
      subcategoryName: 'Barbearia',
      services: ['barba', 'corte masculino'],
      specialties: ['degradê'],
      attributeNames: ['Wi-Fi'],
      synonyms: ['cortar cabelo', 'barbeiro'],
      neighborhood: 'Centro',
      cityName: 'Bauru',
    });

    expect(service.computeContentHash(first)).toBe(
      service.computeContentHash(second),
    );
  });

  it('excludes contact, geo, hours and rating-like fields from canonical text', () => {
    const text = service.buildCanonicalText({
      name: 'Restaurante Example',
      categoryName: 'Restaurante',
      subcategoryName: null,
      services: ['almoco'],
      specialties: [],
      attributeNames: [],
      synonyms: [],
      neighborhood: 'Jardins',
      cityName: 'São Paulo',
    });

    expect(text).not.toMatch(/telefone|whatsapp|email|lat|lng|horario|nota|@/i);
    expect(text).toContain('bairro: jardins');
    expect(text).toContain('cidade: são paulo');
  });

  it('preserves contentHash when synonym set matches legacy global-only resolution', () => {
    const input = {
      name: 'Barbearia Central',
      categoryName: 'Beleza',
      subcategoryName: 'Barbearia',
      services: ['corte masculino'],
      specialties: ['degradê'],
      attributeNames: ['Wi-Fi'],
      neighborhood: 'Centro',
      cityName: 'São Paulo',
    };
    const legacySynonyms = ['barbeiro', 'cortar cabelo'];
    const cityAwareGlobalOnlySynonyms = ['cortar cabelo', 'barbeiro'];

    const legacyHash = service.computeContentHash(
      service.buildCanonicalText({
        ...input,
        synonyms: legacySynonyms,
      }),
    );
    const cityAwareHash = service.computeContentHash(
      service.buildCanonicalText({
        ...input,
        synonyms: cityAwareGlobalOnlySynonyms,
      }),
    );

    expect(cityAwareHash).toBe(legacyHash);
  });

  it('hashes enrichment source deterministically', () => {
    const hash = service.computeSourceHash({
      name: 'Salão Bella',
      description: 'Cortes femininos',
      categorySlug: 'beleza',
      subcategorySlug: 'salao-de-beleza',
      categoryName: 'Beleza',
      subcategoryName: 'Salão de beleza',
    });

    expect(hash).toHaveLength(64);
    expect(hash).toBe(
      createHash('sha256')
        .update(
          JSON.stringify({
            name: 'salão bella',
            description: 'cortes femininos',
            categorySlug: 'beleza',
            subcategorySlug: 'salao-de-beleza',
          }),
        )
        .digest('hex'),
    );
  });
});
