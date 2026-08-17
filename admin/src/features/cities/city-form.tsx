'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Globe, MapPin } from 'lucide-react';
import Link from 'next/link';
import { AdminBreadcrumb } from '~/components/layouts/admin-breadcrumb';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { useActionState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import {
  createCityAction,
  updateCityAction,
} from '~/actions/cities.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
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
import {
  CITY_DUPLICATE_REASON,
  CITY_HOSTNAME_DUPLICATE_REASON,
  CITY_SLUG_DUPLICATE_REASON,
  type CityDto,
} from '~/features/cities/city.types';
import {
  cityFormSchema,
  type CityFormValues,
} from '~/features/cities/city-form.schema';
import { BRAZILIAN_STATE_CODES } from '~/lib/brazilian-states';

type CityFormProps = {
  mode: 'create' | 'edit';
  city?: CityDto;
};

const CONFLICT_ERROR_IDS: Record<string, string> = {
  [CITY_DUPLICATE_REASON]: 'city-duplicate-error',
  [CITY_SLUG_DUPLICATE_REASON]: 'city-slug-duplicate-error',
  [CITY_HOSTNAME_DUPLICATE_REASON]: 'city-hostname-duplicate-error',
};

export function CityForm({ mode, city }: CityFormProps) {
  const boundAction =
    mode === 'create'
      ? createCityAction
      : updateCityAction.bind(null, city?.id ?? '');

  const [state, formAction, pending] = useActionState(boundAction, null);

  const form = useForm<CityFormValues>({
    resolver: zodResolver(cityFormSchema),
    defaultValues: {
      name: city?.name ?? '',
      stateCode: city?.stateCode ?? '',
      slug: city?.slug ?? '',
      hostname: city?.hostname ?? '',
    },
  });

  const stateCode = useWatch({ control: form.control, name: 'stateCode' });
  const conflictReason =
    state && !state.ok ? state.error.reason : undefined;
  const conflictErrorId = conflictReason
    ? CONFLICT_ERROR_IDS[conflictReason]
    : undefined;

  const pageTitle = mode === 'create' ? 'Nova cidade' : 'Editar cidade';
  const pageDescription =
    mode === 'create'
      ? 'Preencha nome e UF. O país permanece Brasil nesta entrega.'
      : 'Atualize nome, UF, slug e hostname. O status é alterado na listagem.';

  return (
    <div className="admin-page-enter mx-auto w-full max-w-2xl space-y-6">
      <AdminBreadcrumb
        items={[
          { label: 'Cidades', href: '/cidades' },
          { label: pageTitle },
        ]}
      />

      <AdminPageHeader
        title={pageTitle}
        description={pageDescription}
        badge={
          mode === 'edit' && city ? (
            city.isActive ? (
              <Badge
                variant="success"
                className="mt-1 rounded-full ring-1 ring-[var(--color-success-default)]/20"
              >
                Ativa
              </Badge>
            ) : (
              <Badge variant="secondary" className="mt-1 rounded-full ring-1 ring-border">
                Inativa
              </Badge>
            )
          ) : undefined
        }
      />

      <Card className="card-elevated rounded-2xl border-border/80 bg-card p-6 sm:p-8">
        <CardContent className="p-0">
          <form
            action={formAction}
            className="space-y-8"
            noValidate
            onSubmit={(event) => {
              const parsed = cityFormSchema.safeParse(form.getValues());
              if (!parsed.success) {
                event.preventDefault();
                void form.trigger();
              }
            }}
          >
            {state && !state.ok && conflictErrorId ? (
              <Alert variant="destructive" id={conflictErrorId}>
                <AlertDescription>{state.error.message}</AlertDescription>
              </Alert>
            ) : null}
            {state && !state.ok && !conflictErrorId ? (
              <Alert variant="destructive">
                <AlertDescription>{state.error.message}</AlertDescription>
              </Alert>
            ) : null}

            <fieldset className="space-y-5">
              <legend className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                Localização
              </legend>

              <div className="space-y-2">
                <Label htmlFor="name">
                  Nome da cidade{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="name"
                  {...form.register('name')}
                  placeholder="Ex.: Florianópolis"
                  className="input-refined min-h-[44px] bg-muted/40 focus-visible:bg-background"
                  aria-invalid={Boolean(form.formState.errors.name)}
                />
                {form.formState.errors.name ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.name.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="stateCode">
                  UF{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Select
                  value={stateCode || undefined}
                  onValueChange={(value) =>
                    form.setValue('stateCode', value, { shouldValidate: true })
                  }
                >
                  <SelectTrigger
                    id="stateCode"
                    className="input-refined min-h-[44px] bg-muted/40 focus:bg-background"
                  >
                    <SelectValue placeholder="Selecione o estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {BRAZILIAN_STATE_CODES.map((uf) => (
                      <SelectItem key={uf} value={uf}>
                        {uf}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <input type="hidden" name="stateCode" value={stateCode} />
                {form.formState.errors.stateCode ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.stateCode.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="country">País</Label>
                <Input
                  id="country"
                  name="country"
                  defaultValue="Brasil"
                  readOnly
                  aria-readonly="true"
                  className="min-h-[44px] cursor-not-allowed border-border/60 bg-muted/60 text-muted-foreground"
                />
              </div>
            </fieldset>

            <div className="border-t border-border/60" role="separator" />

            <fieldset className="space-y-5">
              <legend className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Globe className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                Identificadores web
              </legend>

              <div className="space-y-2">
                <Label htmlFor="slug">Slug</Label>
                <Input
                  id="slug"
                  {...form.register('slug')}
                  className="input-refined min-h-[44px] bg-muted/40 font-mono text-sm focus-visible:bg-background"
                  aria-invalid={Boolean(form.formState.errors.slug)}
                  autoComplete="off"
                  placeholder="ex.: florianopolis-sc"
                />
                {form.formState.errors.slug ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.slug.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Identificador único usado em URLs e integrações.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="hostname">Hostname (opcional)</Label>
                <Input
                  id="hostname"
                  {...form.register('hostname')}
                  className="input-refined min-h-[44px] bg-muted/40 font-mono text-sm focus-visible:bg-background"
                  aria-invalid={Boolean(form.formState.errors.hostname)}
                  autoComplete="off"
                  placeholder="ex.: sp.guia.com.br"
                />
                {form.formState.errors.hostname ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.hostname.message}
                  </p>
                ) : null}
              </div>
            </fieldset>

            {mode === 'create' ? (
              <div className="rounded-lg border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                A cidade será criada com status{' '}
                <strong className="text-foreground">Ativa</strong>.
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="min-h-[44px] sm:flex-1"
                asChild
              >
                <Link href="/cidades">Cancelar</Link>
              </Button>
              <Button
                type="submit"
                className="min-h-[44px] shadow-sm sm:flex-[1.5]"
                disabled={pending}
              >
                {pending
                  ? 'Salvando…'
                  : mode === 'create'
                    ? 'Salvar cidade'
                    : 'Salvar'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
