'use client';

import { Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useTransition } from 'react';

import {
  createCitySynonym,
  deleteCitySynonym,
} from '~/actions/taxonomy-city/synonyms.actions';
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
import { buildCityQueryString } from '~/features/taxonomy-city/resolve-city-scope';
import type {
  ScopedAttributeDto,
  ScopedCategoryDto,
  ScopedSynonymDto,
} from '~/features/taxonomy-city/taxonomy-city.types';
import { TaxonomySynonymTable } from '~/features/taxonomy/components/taxonomy-synonym-table';

type CityTaxonomySynonymsViewProps = {
  cityId: string;
  synonyms: ScopedSynonymDto[];
  categories: ScopedCategoryDto[];
  attributes: ScopedAttributeDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  kind?: string;
};

export function CityTaxonomySynonymsView({
  cityId,
  synonyms,
  categories,
  attributes,
  page,
  limit,
  total,
  totalPages,
  search,
  kind,
}: CityTaxonomySynonymsViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const paginationQuery = {
    cidade: cityId,
    search,
    kind,
  };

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
      params.set('cidade', cityId);
      params.delete('page');
      startTransition(() => {
        router.push(`/taxonomia-cidade/sinonimos?${params.toString()}`);
      });
    },
    [cityId, router, searchParams],
  );

  return (
    <div className="admin-page-enter space-y-6">
      <AdminPageHeader
        title="Sinônimos"
        description="Globais são somente leitura. Cadastre termos locais para gírias regionais."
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
              <Label htmlFor="synonym-search">Buscar termo</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="synonym-search"
                  name="search"
                  type="search"
                  key={search}
                  defaultValue={search}
                  placeholder="Ex.: barbeiro"
                  className="input-refined min-h-[44px] bg-muted/40 pl-10"
                  aria-busy={pending}
                />
              </div>
            </div>
            <div className="w-full space-y-2 sm:w-auto sm:min-w-[160px]">
              <Label htmlFor="synonym-kind">Tipo de alvo</Label>
              <Select
                value={kind || 'all'}
                onValueChange={(value) => {
                  pushFilters({
                    kind:
                      value === 'all'
                        ? undefined
                        : value === 'category'
                          ? 'CATEGORY'
                          : 'ATTRIBUTE',
                  });
                }}
              >
                <SelectTrigger id="synonym-kind" className="min-h-[44px]">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="category">Categoria</SelectItem>
                  <SelectItem value="attribute">Atributo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </form>
        </CardContent>
      </Card>

      <TaxonomySynonymTable
        synonyms={synonyms}
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        search={search}
        kind={kind}
        categories={categories.filter((item) => item.activeInCity)}
        attributes={attributes.filter((item) => item.activeInCity)}
        basePath="/taxonomia-cidade/sinonimos"
        paginationQuery={paginationQuery}
        showCityScope
        onCreateSynonym={async (input) =>
          createCitySynonym({ ...input, cityId })
        }
        onDeleteSynonym={async (id) => deleteCitySynonym(cityId, id)}
      />
    </div>
  );
}
