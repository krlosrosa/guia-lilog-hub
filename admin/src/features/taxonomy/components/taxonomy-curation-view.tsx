'use client';

import { Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useTransition } from 'react';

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
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { SemanticCurationTable } from '~/features/taxonomy/components/semantic-curation-table';
import type {
  CurationListItemDto,
  CurationStats,
} from '~/features/taxonomy/taxonomy.types';

type TaxonomyCurationViewProps = {
  items: CurationListItemDto[];
  stats: CurationStats;
  cities: Array<{ id: string; label: string }>;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  cityId?: string;
  priority?: string;
};

export function TaxonomyCurationView({
  items,
  stats,
  cities,
  page,
  limit,
  total,
  totalPages,
  search,
  cityId,
  priority,
}: TaxonomyCurationViewProps) {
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
        router.push(`/taxonomia/curadoria?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

  return (
    <div className="admin-page-enter space-y-6">
      <AdminPageHeader
        title="Curadoria de enriquecimento"
        description="Revise e corrija o conteúdo semântico gerado por IA por estabelecimento."
      />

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
              <Label htmlFor="curation-search">Estabelecimento</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="curation-search"
                  name="search"
                  type="search"
                  key={search}
                  defaultValue={search}
                  placeholder="Nome ou slug"
                  className="input-refined min-h-[44px] bg-muted/40 pl-10"
                  aria-busy={pending}
                />
              </div>
            </div>
            <div className="w-full space-y-2 sm:w-auto sm:min-w-[180px]">
              <Label htmlFor="curation-city">Cidade</Label>
              <Select
                value={cityId || 'all'}
                onValueChange={(value) => {
                  pushFilters({ cityId: value === 'all' ? undefined : value });
                }}
              >
                <SelectTrigger id="curation-city" className="min-h-[44px]">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {cities.map((city) => (
                    <SelectItem key={city.id} value={city.id}>
                      {city.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full space-y-2 sm:w-auto sm:min-w-[180px]">
              <Label htmlFor="curation-priority">Prioridade</Label>
              <Select
                value={priority || 'all'}
                onValueChange={(value) => {
                  pushFilters({
                    priority: value === 'all' ? undefined : value,
                  });
                }}
              >
                <SelectTrigger id="curation-priority" className="min-h-[44px]">
                  <SelectValue placeholder="Todas pendências" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas pendências</SelectItem>
                  <SelectItem value="low-confidence">Baixa confiança</SelectItem>
                  <SelectItem value="unclassified">Não classificado</SelectItem>
                  <SelectItem value="stale">STALE</SelectItem>
                  <SelectItem value="curated">Já curados</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </form>
        </CardContent>
      </Card>

      <SemanticCurationTable
        items={items}
        stats={stats}
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        search={search}
        cityId={cityId}
        priority={priority}
      />
    </div>
  );
}
