import { cn } from '~/lib/utils';

type TaxonomyStaleNoticeProps = {
  staleCount: number;
  className?: string;
  cityLabel?: string;
};

export function TaxonomyStaleNotice({
  staleCount,
  className,
  cityLabel,
}: TaxonomyStaleNoticeProps) {
  if (staleCount <= 0) {
    return null;
  }

  const scopeSuffix = cityLabel ? ` em ${cityLabel}` : '';
  const label =
    staleCount === 1
      ? `1 estabelecimento será reindexado em segundo plano${scopeSuffix}.`
      : `${staleCount} estabelecimentos serão reindexados em segundo plano${scopeSuffix}.`;

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        'rounded-lg border border-[color-mix(in_srgb,var(--color-warning-default)_30%,transparent)] bg-[var(--color-warning-surface)] px-4 py-3 text-sm text-[var(--color-warning-foreground)]',
        className,
      )}
    >
      {label} A reindexação é assíncrona — a busca pode levar alguns instantes para
      refletir a alteração.
    </p>
  );
}
