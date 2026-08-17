const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function suggestSlugFromName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function isValidSlugFormat(slug: string): boolean {
  if (!slug.trim()) {
    return true;
  }

  return SLUG_PATTERN.test(slug.trim().toLowerCase());
}

export const DESCRIPTION_MAX_LENGTH = 300;
