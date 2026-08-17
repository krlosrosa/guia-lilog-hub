import Link from 'next/link';

import { Button } from '~/components/ui/button';

type FranchiseePaginationProps = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  cityId?: string;
  isActive?: string;
};

function buildPageHref(
  targetPage: number,
  params: Omit<FranchiseePaginationProps, 'total' | 'totalPages' | 'limit'>,
): string {
  const searchParams = new URLSearchParams();
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.cityId) {
    searchParams.set('cityId', params.cityId);
  }
  if (params.isActive) {
    searchParams.set('isActive', params.isActive);
  }
  if (targetPage > 1) {
    searchParams.set('page', String(targetPage));
  }
  const query = searchParams.toString();
  return query ? `/franqueados?${query}` : '/franqueados';
}

export function FranchiseePagination({
  page,
  limit,
  total,
  totalPages,
  search,
  cityId,
  isActive,
}: FranchiseePaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const filterParams = { page, search, cityId, isActive };

  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3.5 text-sm text-muted-foreground">
      <p>
        Mostrando{' '}
        <span className="font-medium text-foreground">
          {from}–{to}
        </span>{' '}
        de {total} franqueados
      </p>
      <nav aria-label="Paginação" className="flex gap-2">
        <Button
          variant="outline"
          className="min-h-[44px]"
          disabled={page <= 1}
          asChild={page > 1}
        >
          {page > 1 ? (
            <Link href={buildPageHref(page - 1, filterParams)}>Anterior</Link>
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
            <Link href={buildPageHref(page + 1, filterParams)}>Próxima</Link>
          ) : (
            <span>Próxima</span>
          )}
        </Button>
      </nav>
    </footer>
  );
}
