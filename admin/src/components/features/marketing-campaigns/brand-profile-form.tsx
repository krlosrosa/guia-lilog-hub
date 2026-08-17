'use client';

import { useState, useTransition } from 'react';

import { saveBrandProfile } from '~/actions/marketing-campaigns.actions';
import { BrandPalettePreview } from '~/components/features/marketing-campaigns/brand-palette-preview';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import type { BrandProfileDto } from '~/features/marketing-campaigns/marketing-campaigns.types';
import { track } from '~/lib/analytics/track';

const DEFAULT_COLORS = ['#2563EB', '#10B981', '#F59E0B'];

type BrandProfileFormProps = {
  initialProfile: BrandProfileDto | null;
};

export function BrandProfileForm({ initialProfile }: BrandProfileFormProps) {
  const [brandName, setBrandName] = useState(initialProfile?.brandName ?? '');
  const [colors, setColors] = useState<string[]>(
    initialProfile?.palette.colors.length
      ? initialProfile.palette.colors
      : DEFAULT_COLORS,
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateColor = (index: number, value: string) => {
    setColors((current) =>
      current.map((color, colorIndex) => (colorIndex === index ? value : color)),
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const result = await saveBrandProfile({
        colors,
        brandName: brandName.trim() || null,
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      track('franchisee_brand_profile_saved', {});
      setSuccess('Perfil de marca salvo com sucesso.');
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6"
      data-component="BrandProfileForm"
      data-testid="brand-profile-form"
    >
      <div className="space-y-2">
        <Label htmlFor="brand-name">Nome da marca (opcional)</Label>
        <Input
          id="brand-name"
          value={brandName}
          onChange={(event) => setBrandName(event.target.value)}
          placeholder="Ex.: Guia Comercial Bauru"
        />
      </div>

      <fieldset className="space-y-4">
        <legend className="text-sm font-medium">Paleta de cores</legend>
        <p className="text-sm text-muted-foreground">
          Essas cores serão aplicadas ao conteúdo gerado pela IA, não à interface do portal.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          {colors.map((color, index) => (
            <div key={`color-${index}`} className="space-y-2">
              <Label htmlFor={`brand-color-${index}`}>Cor {index + 1}</Label>
              <div className="flex items-center gap-2">
                <input
                  id={`brand-color-${index}`}
                  type="color"
                  value={color}
                  onChange={(event) => updateColor(index, event.target.value)}
                  aria-label={`Selecionar cor ${index + 1}`}
                  className="h-11 w-11 cursor-pointer rounded-lg border border-border bg-transparent p-1"
                />
                <Input
                  value={color}
                  onChange={(event) => updateColor(index, event.target.value)}
                  aria-label={`Valor hexadecimal da cor ${index + 1}`}
                />
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <BrandPalettePreview colors={colors} brandName={brandName} />

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {success ? (
        <Alert>
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" disabled={isPending} className="min-h-[44px]">
        {isPending ? 'Salvando…' : 'Salvar perfil de marca'}
      </Button>
    </form>
  );
}
