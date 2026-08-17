export const LAST_CITY_REMOVE_TITLE =
  'Franqueado deve manter ao menos uma cidade';

export function isLastCityLink(cityCount: number): boolean {
  return cityCount <= 1;
}

export function canRemoveCityLink(cityCount: number): boolean {
  return cityCount > 1;
}

export function formatCityLinkLabel(
  city: Pick<{ name: string; stateCode: string }, 'name' | 'stateCode'>,
): string {
  return `${city.name} — ${city.stateCode}`;
}

export function formatCityLinkSubtitle(
  city: Pick<{ stateCode: string; slug: string }, 'stateCode' | 'slug'>,
): string {
  return `${city.stateCode} · slug: ${city.slug}`;
}

export function getNameInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export function getFirstName(name: string): string {
  const first = name.trim().split(/\s+/).filter(Boolean)[0];
  return first ?? name;
}
