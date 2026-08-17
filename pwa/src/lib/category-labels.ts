export const ESTABLISHMENT_CATEGORY_LABELS: Record<string, string> = {
  RESTAURANT: 'Restaurante',
  BEAUTY: 'Beleza',
  HEALTH: 'Saúde',
  FASHION: 'Moda',
  SERVICES: 'Serviços',
  OTHER: 'Outros',
};

export function getCategoryLabel(category: string | null): string {
  if (!category) {
    return 'Outros';
  }

  return ESTABLISHMENT_CATEGORY_LABELS[category] ?? 'Outros';
}
