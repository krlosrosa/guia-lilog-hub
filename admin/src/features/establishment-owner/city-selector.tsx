'use client';

import { useState } from 'react';

import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import type { PublicCity } from '~/lib/city-context';
import { GoogleSignInButton } from '~/features/establishment-owner/google-sign-in-button';
import { cn } from '~/lib/utils';

type CitySelectorProps = {
  cities: PublicCity[];
  className?: string;
};

export function CitySelector({ cities, className }: CitySelectorProps) {
  const [selectedCityId, setSelectedCityId] = useState<string>('');

  return (
    <div className={cn('space-y-5', className)}>
      <div>
        <Label htmlFor="owner-city-select">Cidade</Label>
        <Select
          value={selectedCityId}
          onValueChange={setSelectedCityId}
          required
        >
          <SelectTrigger
            id="owner-city-select"
            className="input-refined mt-2 min-h-11 bg-muted/30"
            aria-required="true"
          >
            <SelectValue placeholder="Selecione uma cidade ativa…" />
          </SelectTrigger>
          <SelectContent>
            {cities.map((city) => (
              <SelectItem key={city.id} value={city.id}>
                {city.name} · {city.stateCode}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="mt-2 text-xs text-muted-foreground">
          Somente cidades ativas cadastradas pelo Guia Comercial aparecem aqui.
        </p>
      </div>

      {selectedCityId ? (
        <GoogleSignInButton
          cityId={selectedCityId}
          label="Continuar com Google"
        />
      ) : (
        <p
          className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-3 text-center text-sm text-muted-foreground"
          role="status"
        >
          Selecione uma cidade para continuar com o Google.
        </p>
      )}
    </div>
  );
}
