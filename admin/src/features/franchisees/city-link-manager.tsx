'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import {
  linkFranchiseeCity,
  swapFranchiseeCity,
  unlinkFranchiseeCity,
} from '~/actions/franchisees.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import type { CityDto } from '~/features/cities/city.types';
import {
  canRemoveCityLink,
  formatCityLinkLabel,
  formatCityLinkSubtitle,
  LAST_CITY_REMOVE_TITLE,
} from '~/features/franchisees/city-link-manager.helpers';
import type { FranchiseeCityDto } from '~/features/franchisees/franchisee.types';

type CityLinkManagerProps = {
  franchiseeId: string;
  linkedCities: FranchiseeCityDto[];
  availableCities: CityDto[];
};

type DialogMode = 'link' | 'swap' | null;

export function CityLinkManager({
  franchiseeId,
  linkedCities,
  availableCities,
}: CityLinkManagerProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [selectedCityId, setSelectedCityId] = useState('');
  const [swapFromCityId, setSwapFromCityId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const swapSourceCity = linkedCities.find((city) => city.cityId === swapFromCityId);
  const swapOptions = availableCities.filter(
    (city) => city.id !== swapFromCityId,
  );

  function closeDialog() {
    setDialogMode(null);
    setSelectedCityId('');
    setSwapFromCityId(null);
    setErrorMessage(null);
  }

  function openLinkDialog() {
    setErrorMessage(null);
    setSelectedCityId('');
    setDialogMode('link');
  }

  function openSwapDialog(cityId: string) {
    setErrorMessage(null);
    setSelectedCityId('');
    setSwapFromCityId(cityId);
    setDialogMode('swap');
  }

  function handleLink() {
    if (!selectedCityId) {
      return;
    }
    startTransition(async () => {
      const result = await linkFranchiseeCity(franchiseeId, selectedCityId);
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }
      closeDialog();
      router.refresh();
    });
  }

  function handleSwap() {
    if (!swapFromCityId || !selectedCityId) {
      return;
    }
    startTransition(async () => {
      const result = await swapFranchiseeCity(
        franchiseeId,
        swapFromCityId,
        selectedCityId,
      );
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }
      closeDialog();
      router.refresh();
    });
  }

  function handleRemove(cityId: string) {
    startTransition(async () => {
      const result = await unlinkFranchiseeCity(franchiseeId, cityId);
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }
      setErrorMessage(null);
      router.refresh();
    });
  }

  return (
    <div className="border-t border-border/60 pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">
          Cidades vinculadas
        </h2>
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px] gap-1.5"
          onClick={openLinkDialog}
          disabled={pending || availableCities.length === 0}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Vincular cidade
        </Button>
      </div>

      {errorMessage && !dialogMode ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <ul className="space-y-3" aria-label="Lista de cidades vinculadas">
        {linkedCities.map((city) => {
          const removeDisabled = !canRemoveCityLink(linkedCities.length);
          return (
            <li
              key={city.cityId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3"
            >
              <div>
                <p className="font-medium text-foreground">{city.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatCityLinkSubtitle(city)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center px-2 text-sm font-medium text-foreground underline-offset-2 transition-colors hover:underline disabled:opacity-50"
                  disabled={pending || availableCities.length === 0}
                  onClick={() => openSwapDialog(city.cityId)}
                >
                  Trocar
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center px-2 text-sm text-destructive underline-offset-2 transition-colors hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={pending || removeDisabled}
                  aria-disabled={removeDisabled ? true : undefined}
                  title={removeDisabled ? LAST_CITY_REMOVE_TITLE : undefined}
                  onClick={() => {
                    if (!removeDisabled) {
                      handleRemove(city.cityId);
                    }
                  }}
                >
                  Remover
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-xs text-muted-foreground">
        Ao trocar, a cidade de origem fica disponível para outro franqueado.
        Remover exige ao menos uma cidade restante.
      </p>

      <Dialog
        open={dialogMode === 'link'}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
      >
        <DialogContent className="card-elevated max-w-md rounded-2xl border-border/80">
          <DialogHeader>
            <DialogTitle>Vincular cidade</DialogTitle>
            <DialogDescription>
              Selecione uma cidade ativa sem franqueado ativo vinculado.
            </DialogDescription>
          </DialogHeader>
          {errorMessage && dialogMode === 'link' ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="link-city-select">Cidade</Label>
            <Select value={selectedCityId || undefined} onValueChange={setSelectedCityId}>
              <SelectTrigger id="link-city-select" className="min-h-[44px]">
                <SelectValue placeholder="Selecione uma cidade" />
              </SelectTrigger>
              <SelectContent>
                {availableCities.map((city) => (
                  <SelectItem key={city.id} value={city.id}>
                    {formatCityLinkLabel(city)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="gap-3 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={closeDialog}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-[44px]"
              disabled={pending || !selectedCityId}
              onClick={handleLink}
            >
              {pending ? 'Vinculando…' : 'Vincular'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={dialogMode === 'swap'}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
      >
        <DialogContent className="card-elevated max-w-md rounded-2xl border-border/80">
          <DialogHeader>
            <DialogTitle>Trocar cidade</DialogTitle>
            <DialogDescription>
              {swapSourceCity
                ? `Substituir ${swapSourceCity.name} por outra cidade ativa disponível.`
                : 'Selecione a nova cidade para o vínculo.'}
            </DialogDescription>
          </DialogHeader>
          {errorMessage && dialogMode === 'swap' ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="swap-city-select">Nova cidade</Label>
            <Select value={selectedCityId || undefined} onValueChange={setSelectedCityId}>
              <SelectTrigger id="swap-city-select" className="min-h-[44px]">
                <SelectValue placeholder="Selecione a nova cidade" />
              </SelectTrigger>
              <SelectContent>
                {swapOptions.map((city) => (
                  <SelectItem key={city.id} value={city.id}>
                    {formatCityLinkLabel(city)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="gap-3 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={closeDialog}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-[44px]"
              disabled={pending || !selectedCityId}
              onClick={handleSwap}
            >
              {pending ? 'Trocando…' : 'Confirmar troca'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
