'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { AdminBreadcrumb } from '~/components/layouts/admin-breadcrumb';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { createFranchiseeAction } from '~/actions/franchisees.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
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
import type { CityDto } from '~/features/cities/city.types';
import { z } from 'zod';
import {
  franchiseeCreateFormSchema,
  type FranchiseeCreateFormValues,
} from '~/features/franchisees/franchisee-create-form.schema';
import {
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_EMAIL_DUPLICATE_REASON,
  type CreateFranchiseeResult,
} from '~/features/franchisees/franchisee.types';
import { PercentInput } from '~/features/franchisees/percent-input';
import { TemporaryPasswordDialog } from '~/features/franchisees/temporary-password-dialog';
import type { ActionResult } from '~/lib/action-result';

type FranchiseeCreateFormProps = {
  cities: CityDto[];
};

const CONFLICT_ERROR_IDS: Record<string, string> = {
  [FRANCHISEE_EMAIL_DUPLICATE_REASON]: 'franchisee-email-duplicate-error',
  [FRANCHISEE_CITY_OCCUPIED_REASON]: 'franchisee-city-occupied-error',
};

type ModalCredentials = {
  franchiseeName: string;
  cityLabel: string;
  email: string;
  temporaryPassword: string;
};

type FranchiseeCreateFormInput = z.input<typeof franchiseeCreateFormSchema>;

export function FranchiseeCreateForm({ cities }: FranchiseeCreateFormProps) {
  const router = useRouter();
  const cityLabelById = useMemo(
    () =>
      Object.fromEntries(
        cities.map((city) => [city.id, `${city.name} — ${city.stateCode}`]),
      ),
    [cities],
  );

  const boundAction = useMemo(
    () => createFranchiseeAction.bind(null, cityLabelById),
    [cityLabelById],
  );

  const [state, formAction, pending] = useActionState<
    ActionResult<CreateFranchiseeResult> | null,
    FormData
  >(boundAction, null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalCredentials, setModalCredentials] =
    useState<ModalCredentials | null>(null);
  const handledSuccessRef = useRef<string | null>(null);

  const form = useForm<
    FranchiseeCreateFormInput,
    unknown,
    FranchiseeCreateFormValues
  >({
    resolver: zodResolver(franchiseeCreateFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      commissionRate: '',
      cityId: '',
    },
  });

  const cityId = useWatch({ control: form.control, name: 'cityId' });
  const conflictReason =
    state && !state.ok ? state.error.reason : undefined;
  const conflictErrorId = conflictReason
    ? CONFLICT_ERROR_IDS[conflictReason]
    : undefined;
  const emailFieldError =
    conflictReason === FRANCHISEE_EMAIL_DUPLICATE_REASON
      ? state?.ok === false
        ? state.error.message
        : undefined
      : undefined;
  const cityFieldError =
    conflictReason === FRANCHISEE_CITY_OCCUPIED_REASON
      ? state?.ok === false
        ? state.error.message
        : undefined
      : undefined;

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    const successKey = `${state.data.franchisee.id}:${state.data.temporaryPassword}`;
    if (handledSuccessRef.current === successKey) {
      return;
    }

    handledSuccessRef.current = successKey;
    setModalCredentials({
      franchiseeName: state.data.franchisee.name,
      cityLabel: state.data.cityLabel,
      email: state.data.email,
      temporaryPassword: state.data.temporaryPassword,
    });
    setModalOpen(true);
  }, [state]);

  const handleGoToList = () => {
    setModalOpen(false);
    setModalCredentials(null);
    router.push('/franqueados');
  };

  const handleModalOpenChange = (open: boolean) => {
    if (!open && modalOpen) {
      handleGoToList();
      return;
    }
    setModalOpen(open);
  };

  return (
    <>
      <div className="admin-page-enter mx-auto w-full max-w-xl space-y-6">
        <AdminBreadcrumb
          items={[
            { label: 'Franqueados', href: '/franqueados' },
            { label: 'Novo franqueado' },
          ]}
        />

        <AdminPageHeader
          title="Novo franqueado"
          description="Cadastre o operador regional e vincule ao menos uma cidade ativa. Uma senha temporária será gerada automaticamente."
        />

        <Card className="card-elevated rounded-2xl border-border/80 bg-card p-6 sm:p-8">
          <CardContent className="p-0">
            <form
              action={formAction}
              className="space-y-6"
              noValidate
              onSubmit={(event) => {
                const parsed = franchiseeCreateFormSchema.safeParse(
                  form.getValues(),
                );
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

              <div className="space-y-2">
                <Label htmlFor="name">
                  Nome completo{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="name"
                  {...form.register('name')}
                  placeholder="Ex.: Marcos Silva"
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
                <Label htmlFor="email">
                  E-mail{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...form.register('email')}
                  placeholder="marcos.silva@franquia.com.br"
                  className="input-refined min-h-[44px] bg-muted/40 focus-visible:bg-background"
                  aria-invalid={Boolean(
                    form.formState.errors.email || emailFieldError,
                  )}
                  aria-describedby={
                    emailFieldError ? 'franchisee-email-duplicate-error' : undefined
                  }
                />
                {form.formState.errors.email ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.email.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Será usado para login do franqueado.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">
                  Telefone{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  {...form.register('phone')}
                  placeholder="(11) 98765-4321"
                  className="input-refined min-h-[44px] bg-muted/40 focus-visible:bg-background"
                  aria-invalid={Boolean(form.formState.errors.phone)}
                />
                {form.formState.errors.phone ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.phone.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="commissionRate">
                  Taxa de comissão (%){' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <PercentInput
                  id="commissionRate"
                  {...form.register('commissionRate', { valueAsNumber: true })}
                  placeholder="8,5"
                  aria-invalid={Boolean(form.formState.errors.commissionRate)}
                />
                {form.formState.errors.commissionRate ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.commissionRate.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Campo informativo — repasse automático será configurado em
                    entrega futura.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="cityId">
                  Cidade vinculada{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Select
                  value={cityId || undefined}
                  onValueChange={(value) =>
                    form.setValue('cityId', value, { shouldValidate: true })
                  }
                >
                  <SelectTrigger
                    id="cityId"
                    className="input-refined min-h-[44px] bg-muted/40 focus:bg-background"
                    aria-invalid={Boolean(
                      form.formState.errors.cityId || cityFieldError,
                    )}
                    aria-describedby={
                      cityFieldError ? 'franchisee-city-occupied-error' : undefined
                    }
                  >
                    <SelectValue placeholder="Selecione uma cidade ativa" />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((city) => (
                      <SelectItem key={city.id} value={city.id}>
                        {city.name} — {city.stateCode}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <input type="hidden" name="cityId" value={cityId} />
                {form.formState.errors.cityId ? (
                  <p className="text-sm text-destructive" role="alert">
                    {form.formState.errors.cityId.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Cidades com franqueado ativo não aparecem na lista.
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                O franqueado será criado com status{' '}
                <strong className="text-foreground">Ativo</strong> e deverá trocar
                a senha no primeiro login.
              </div>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] sm:flex-1"
                  asChild
                >
                  <Link href="/franqueados">Cancelar</Link>
                </Button>
                <Button
                  type="submit"
                  className="min-h-[44px] shadow-sm sm:flex-[1.5]"
                  disabled={pending}
                >
                  {pending ? 'Salvando…' : 'Salvar franqueado'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {modalCredentials ? (
        <TemporaryPasswordDialog
          open={modalOpen}
          onOpenChange={handleModalOpenChange}
          franchiseeName={modalCredentials.franchiseeName}
          cityLabel={modalCredentials.cityLabel}
          email={modalCredentials.email}
          temporaryPassword={modalCredentials.temporaryPassword}
          onGoToList={handleGoToList}
        />
      ) : null}
    </>
  );
}
