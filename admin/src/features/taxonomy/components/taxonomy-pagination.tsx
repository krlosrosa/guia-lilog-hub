import Link from 'next/link';

import { Button } from '~/components/ui/button';

type TaxonomyPaginationProps = {
  basePath: string;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  query?: Record<string, string | undefined>;
  itemLabel?: string;
};

function buildPageHref(
  basePath: string,
  targetPage: number,
  query: Record<string, string | undefined>,
): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) {
      searchParams.set(key, value);
    }
  }
  if (targetPage > 1) {
    searchParams.set('page', String(targetPage));
  }
  const qs = searchParams.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function TaxonomyPagination({
  basePath,
  page,
  limit,
  total,
  totalPages,
  query = {},
  itemLabel = 'registros',
}: TaxonomyPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3.5 text-sm text-muted-foreground">
      <p>
        Mostrando{' '}
        <span className="font-medium text-foreground">
          {from}–{to}
        </span>{' '}
        de {total} {itemLabel}
      </p>
      <nav aria-label="Paginação" className="flex gap-2">
        <Button
          variant="outline"
          className="min-h-[44px]"
          disabled={page <= 1}
          asChild={page > 1}
        >
          {page > 1 ? (
            <Link href={buildPageHref(basePath, page - 1, query)}>Anterior</Link>
          ) : (
            <span>Anterior</span>
          )}
        </Button>
        <Button
          variant="outline"
          className="min-h-[44px] font-medium text-foreground"
          disabled={page >= totalPages}
          asChild={page < totalPages}
        >
          {page < totalPages ? (
            <Link href={buildPageHref(basePath, page + 1, query)}>Próxima</Link>
          ) : (
            <span>Próxima</span>
          )}
        </Button>
      </nav>
    </footer>
  );
}
