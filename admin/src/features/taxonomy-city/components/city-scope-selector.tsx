'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useTransition } from 'react';

import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import type { FranchiseeCityDto } from '~/features/franchisees/franchisee.types';
import { CITY_SEARCH_PARAM } from '~/features/taxonomy-city/taxonomy-city.types';

type CityScopeSelectorProps = {
  cities: FranchiseeCityDto[];
  activeCityId: string;
  invalidCityFallback?: boolean;
};

export function CityScopeSelector({
  cities,
  activeCityId,
  invalidCityFallback = false,
}: CityScopeSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const liveRef = useRef<HTMLParagraphElement>(null);
  const activeCity = cities.find((city) => city.cityId === activeCityId);

  const pushCity = useCallback(
    (cityId: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(CITY_SEARCH_PARAM, cityId);
      params.delete('page');
      startTransition(() => {
        router.push(`${pathname}?${params.toString()}`);
      });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    if (liveRef.current && activeCity) {
      liveRef.current.textContent = `Cidade ativa: ${activeCity.name} — ${activeCity.stateCode}. Todas as operações usam a taxonomia efetiva desta cidade.`;
    }
  }, [activeCity]);

  if (cities.length <= 1) {
    return (
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">
          {activeCity?.name} — {activeCity?.stateCode}
        </p>
        <p
          id="city-scope-description"
          className="text-xs text-muted-foreground"
        >
          Taxonomia efetiva desta cidade.
        </p>
        <p
          ref={liveRef}
          className="sr-only"
          aria-live="polite"
          aria-atomic="true"
        />
        {invalidCityFallback ? (
          <p role="status" className="text-xs text-[var(--color-warning-foreground)]">
            A cidade solicitada não está disponível. Exibindo{' '}
            {activeCity?.name ?? 'a primeira cidade'}.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="city-scope-select">Cidade ativa</Label>
      <Select
        value={activeCityId}
        onValueChange={pushCity}
        disabled={pending}
      >
        <SelectTrigger
          id="city-scope-select"
          className="min-h-[44px] w-full sm:w-[280px]"
          aria-describedby="city-scope-description"
        >
          <SelectValue placeholder="Selecione a cidade" />
        </SelectTrigger>
        <SelectContent>
          {cities.map((city) => (
            <SelectItem key={city.cityId} value={city.cityId}>
              {city.name} — {city.stateCode}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p
        id="city-scope-description"
        className="text-xs text-muted-foreground"
      >
        Todas as listagens e mutações usam a taxonomia efetiva da cidade
        selecionada.
      </p>
      <p
        ref={liveRef}
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      />
      {invalidCityFallback ? (
        <p role="status" className="text-xs text-[var(--color-warning-foreground)]">
          A cidade solicitada não está disponível. Exibindo{' '}
          {activeCity?.name ?? 'a primeira cidade'}.
        </p>
      ) : null}
    </div>
  );
}
