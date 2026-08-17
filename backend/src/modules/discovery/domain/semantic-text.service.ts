import { createHash } from 'node:crypto';

export type SemanticEnrichmentSource = {
  name: string;
  description: string | null;
  categorySlug: string | null;
  subcategorySlug: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
};

export type CanonicalTextInput = {
  name: string;
  categoryName: string | null;
  subcategoryName: string | null;
  services: string[];
  specialties: string[];
  attributeNames: string[];
  synonyms: string[];
  neighborhood: string | null;
  cityName: string | null;
};

function normalizeToken(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeList(values: string[]): string[] {
  return [...new Set(values.map(normalizeToken).filter(Boolean))].sort();
}

function hashPayload(payload: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

export class SemanticTextService {
  computeSourceHash(source: SemanticEnrichmentSource): string {
    return hashPayload({
      name: normalizeToken(source.name),
      description: source.description
        ? normalizeToken(source.description)
        : null,
      categorySlug: source.categorySlug
        ? normalizeToken(source.categorySlug)
        : null,
      subcategorySlug: source.subcategorySlug
        ? normalizeToken(source.subcategorySlug)
        : null,
    });
  }

  buildCanonicalText(input: CanonicalTextInput): string {
    const sections: string[] = [];

    const name = normalizeToken(input.name);
    if (name) {
      sections.push(`nome: ${name}`);
    }

    const category = input.categoryName
      ? normalizeToken(input.categoryName)
      : null;
    if (category) {
      sections.push(`categoria: ${category}`);
    }

    const subcategory = input.subcategoryName
      ? normalizeToken(input.subcategoryName)
      : null;
    if (subcategory) {
      sections.push(`subcategoria: ${subcategory}`);
    }

    const services = normalizeList(input.services);
    if (services.length > 0) {
      sections.push(`servicos: ${services.join(', ')}`);
    }

    const specialties = normalizeList(input.specialties);
    if (specialties.length > 0) {
      sections.push(`especialidades: ${specialties.join(', ')}`);
    }

    const attributes = normalizeList(input.attributeNames);
    if (attributes.length > 0) {
      sections.push(`atributos: ${attributes.join(', ')}`);
    }

    const synonyms = normalizeList(input.synonyms);
    if (synonyms.length > 0) {
      sections.push(`sinonimos: ${synonyms.join(', ')}`);
    }

    const neighborhood = input.neighborhood
      ? normalizeToken(input.neighborhood)
      : null;
    if (neighborhood) {
      sections.push(`bairro: ${neighborhood}`);
    }

    const cityName = input.cityName ? normalizeToken(input.cityName) : null;
    if (cityName) {
      sections.push(`cidade: ${cityName}`);
    }

    return sections.join('\n');
  }

  computeContentHash(canonicalText: string): string {
    return createHash('sha256').update(canonicalText).digest('hex');
  }
}
