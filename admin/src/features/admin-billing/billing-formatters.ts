const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBrl(value: number): string {
  return brlFormatter.format(value);
}

export function formatMonthlyPrice(value: number): string {
  return `${formatBrl(value)} / mês`;
}

export function formatCatalogPrice(
  value: number,
  type: 'MODULE' | 'SERVICE',
): string {
  if (type === 'MODULE') {
    return `${formatBrl(value)}/mês`;
  }
  return `${formatBrl(value)} único`;
}

export function formatCommissionRate(rate: number): string {
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rate);
  return `${formatted}%`;
}

export function cityLabel(name: string, stateCode: string): string {
  return `${name} / ${stateCode}`;
}

export function subdomainLabel(slug: string): string {
  return `${slug}.guia.app`;
}
