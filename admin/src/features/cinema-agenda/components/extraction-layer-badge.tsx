import { cn } from '~/lib/utils';
import type { ExtractionLayer } from '~/features/cinema-agenda/cinema-agenda.types';

type ExtractionLayerBadgeProps = {
  layer: ExtractionLayer | null;
  templateVersion?: number | null;
  forceAi?: boolean;
  className?: string;
};

const LAYER_LABELS: Record<ExtractionLayer, string> = {
  STRUCTURED_DATA: 'Dado estruturado',
  SITE_ADAPTER: 'Adapter do site',
  TEMPLATE: 'Template',
  LLM: 'IA',
};

const LAYER_CLASSES: Record<ExtractionLayer, string> = {
  STRUCTURED_DATA:
    'bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]',
  SITE_ADAPTER:
    'bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]',
  TEMPLATE:
    'bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]',
  LLM: 'bg-[var(--color-info-surface)] text-[var(--color-info-foreground)]',
};

export function getExtractionLayerLabel(
  layer: ExtractionLayer | null,
  forceAi = false,
): string {
  if (!layer) {
    return 'Origem desconhecida';
  }

  if (forceAi && layer === 'LLM') {
    return 'IA (recoleta forçada)';
  }

  return LAYER_LABELS[layer];
}

export function ExtractionLayerBadge({
  layer,
  templateVersion,
  forceAi = false,
  className,
}: ExtractionLayerBadgeProps) {
  if (!layer) {
    return null;
  }

  const label = getExtractionLayerLabel(layer, forceAi);
  const versionSuffix =
    layer === 'TEMPLATE' && templateVersion
      ? ` · v${templateVersion}`
      : '';

  return (
    <span
      data-component="ExtractionLayerBadge"
      data-layer={layer}
      aria-label={`Origem da coleta: ${label}${versionSuffix}`}
      className={cn(
        'inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
        LAYER_CLASSES[layer],
        className,
      )}
    >
      {label}
      {versionSuffix}
    </span>
  );
}
