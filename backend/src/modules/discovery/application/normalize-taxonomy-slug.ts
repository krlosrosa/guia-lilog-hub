export function normalizeTaxonomySlug(slug: string): string {
  return slug.trim().toLowerCase().replace(/\s+/g, '-');
}
