import { EstablishmentSlug } from '~/modules/establishments/domain/establishment-slug.vo';

const SLUG_MAX_LENGTH = 120;

export class SlugGenerator {
  static slugify(raw: string): string {
    const slug = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '');

    if (slug.length < 2) {
      throw new Error('Unable to generate a valid slug from name');
    }

    return slug.slice(0, SLUG_MAX_LENGTH);
  }

  static generateUniqueSlug(name: string, existingSlugs: string[]): string {
    const baseSlug = SlugGenerator.slugify(name);
    const normalizedExisting = new Set(
      existingSlugs.map((slug) => slug.toLowerCase()),
    );

    if (!normalizedExisting.has(baseSlug)) {
      return EstablishmentSlug.create(baseSlug).toString();
    }

    let suffix = 2;
    while (suffix <= 9999) {
      const suffixText = `-${suffix}`;
      const maxBaseLength = SLUG_MAX_LENGTH - suffixText.length;
      const truncatedBase = baseSlug.slice(0, maxBaseLength);
      const candidate = `${truncatedBase}${suffixText}`;

      if (!normalizedExisting.has(candidate)) {
        return EstablishmentSlug.create(candidate).toString();
      }

      suffix += 1;
    }

    throw new Error('Unable to generate a unique slug for this city');
  }
}
