'use client';

import { Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useTransition } from 'react';

import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { BRAZILIAN_STATE_CODES } from '~/lib/brazilian-states';

type CityFiltersProps = {
  initialSearch?: string;
  initialStateCode?: string;
  initialIsActive?: string;
};

export function CityFilters({
  initialSearch = '',
  initialStateCode = '',
  initialIsActive = '',
}: CityFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const pushFilters = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      }
      params.delete('page');
      startTransition(() => {
        router.push(`/cidades?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

  return (
    <Card className="card-elevated admin-filters-panel border-border/80">
      <CardContent className="pt-6">
        <form
          className="flex flex-wrap items-end gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            pushFilters({
              search: String(formData.get('search') ?? '').trim() || undefined,
            });
          }}
        >
          <div className="min-w-[220px] flex-1 space-y-2">
            <Label htmlFor="city-search">Buscar por nome</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="city-search"
                name="search"
                type="search"
                key={initialSearch}
                defaultValue={initialSearch}
                placeholder="Ex.: São Paulo"
                className="input-refined min-h-[44px] bg-muted/40 pl-10 pr-12 focus-visible:bg-background"
                aria-busy={pending}
              />
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                disabled={pending}
                aria-label="Buscar cidades"
              >
                <Search aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="w-full space-y-2 sm:w-auto sm:min-w-[108px]">
            <Label htmlFor="state-filter">UF</Label>
            <Select
              value={initialStateCode || 'all'}
              onValueChange={(value) => {
                pushFilters({
                  stateCode: value === 'all' ? undefined : value,
                });
              }}
            >
              <SelectTrigger
                id="state-filter"
                className="input-refined min-h-[44px] w-full bg-muted/40 focus:bg-background"
              >
                <SelectValue placeholder="Todas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {BRAZILIAN_STATE_CODES.map((uf) => (
                  <SelectItem key={uf} value={uf}>
                    {uf}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-full space-y-2 sm:w-auto sm:min-w-[140px]">
            <Label htmlFor="status-filter">Status</Label>
            <Select
              value={initialIsActive || 'all'}
              onValueChange={(value) => {
                pushFilters({
                  isActive:
                    value === 'all'
                      ? undefined
                      : value === 'active'
                        ? 'true'
                        : 'false',
                });
              }}
            >
              <SelectTrigger
                id="status-filter"
                className="input-refined min-h-[44px] w-full bg-muted/40 focus:bg-background"
              >
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Ativas</SelectItem>
                <SelectItem value="inactive">Inativas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function CityFiltersActions() {
  return (
    <Button asChild className="min-h-[44px] shrink-0 shadow-sm">
      <Link href="/cidades/nova">
        <Plus aria-hidden="true" />
        Nova cidade
      </Link>
    </Button>
  );
}
