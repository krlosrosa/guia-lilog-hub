'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { AdminBreadcrumb } from '~/components/layouts/admin-breadcrumb';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { useRouter } from 'next/navigation';
import { useActionState, useTransition } from 'react';
import { useForm } from 'react-hook-form';

import {
  toggleFranchiseeStatus,
  updateFranchiseeAction,
} from '~/actions/franchisees.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import type { CityDto } from '~/features/cities/city.types';
import { CityLinkManager } from '~/features/franchisees/city-link-manager';
import {
  franchiseeEditFormSchema,
  type FranchiseeEditFormValues,
} from '~/features/franchisees/franchisee-edit-form.schema';
import {
  formatBrazilianPhone,
  formatCommissionRate,
  type FranchiseeDetailDto,
  type FranchiseeDto,
} from '~/features/franchisees/franchisee.types';
import { PercentInput } from '~/features/franchisees/percent-input';
import type { ActionResult } from '~/lib/action-result';
import { z } from 'zod';

type FranchiseeEditFormProps = {
  franchisee: FranchiseeDetailDto;
  availableCities: CityDto[];
};

type FranchiseeEditFormInput = z.input<typeof franchiseeEditFormSchema>;

export function FranchiseeEditForm({
  franchisee,
  availableCities,
}: FranchiseeEditFormProps) {
  const router = useRouter();
  const [togglePending, startToggleTransition] = useTransition();
  const boundAction = updateFranchiseeAction.bind(null, franchisee.id);
  const [state, formAction, pending] = useActionState<
    ActionResult<FranchiseeDto> | null,
    FormData
  >(boundAction, null);

  const form = useForm<
    FranchiseeEditFormInput,
    unknown,
    FranchiseeEditFormValues
  >({
    resolver: zodResolver(franchiseeEditFormSchema),
    defaultValues: {
      name: franchisee.name,
      phone: formatBrazilianPhone(franchisee.phone),
      commissionRate: franchisee.commissionRate,
    },
  });

  function handleToggleStatus() {
    startToggleTransition(async () => {
      await toggleFranchiseeStatus(franchisee.id, !franchisee.isActive);
      router.refresh();
    });
  }

  return (
    <div className="admin-page-enter mx-auto w-full max-w-2xl space-y-6">
      <AdminBreadcrumb
        items={[
          { label: 'Franqueados', href: '/franqueados' },
          { label: franchisee.name },
        ]}
      />

      <AdminPageHeader
        title="Editar franqueado"
        description={franchisee.email}
        badge={
          franchisee.isActive ? (
            <Badge
              variant="success"
              className="mt-1 rounded-full ring-1 ring-[var(--color-success-default)]/20"
            >
              Ativo
            </Badge>
          ) : (
            <Badge variant="secondary" className="mt-1 rounded-full ring-1 ring-border">
              Inativo
            </Badge>
          )
        }
        actions={
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            disabled={togglePending}
            onClick={handleToggleStatus}
          >
            {franchisee.isActive ? 'Desativar franqueado' : 'Ativar franqueado'}
          </Button>
        }
      />

      <Card className="card-elevated rounded-2xl border-border/80 bg-card p-6 sm:p-8">
        <CardContent className="space-y-6 p-0">
          <form
            action={formAction}
            className="space-y-6"
            noValidate
            onSubmit={(event) => {
              const parsed = franchiseeEditFormSchema.safeParse(form.getValues());
              if (!parsed.success) {
                event.preventDefault();
                void form.trigger();
              }
            }}
          >
            {state && !state.ok ? (
              <Alert variant="destructive">
                <AlertDescription>{state.error.message}</AlertDescription>
              </Alert>
            ) : null}
            {state?.ok ? (
              <Alert role="status">
                <AlertDescription>Alterações salvas com sucesso.</AlertDescription>
              </Alert>
            ) : null}

            <fieldset className="space-y-5 border-0 p-0">
              <legend className="mb-1 text-sm font-semibold text-foreground">
                Dados do franqueado
              </legend>

              <div className="space-y-2">
                <Label htmlFor="name">Nome completo</Label>
                <Input
                  id="name"
                  {...form.register('name')}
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
                <Label htmlFor="email" className="text-muted-foreground">
                  E-mail
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={franchisee.email}
                  readOnly
                  aria-readonly="true"
                  className="min-h-[44px] cursor-not-allowed border-border/60 bg-muted text-muted-foreground"
                />
                <p className="text-xs text-muted-foreground">
                  E-mail não pode ser alterado nesta entrega.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="phone">Telefone</Label>
                  <Input
                    id="phone"
                    type="tel"
                    {...form.register('phone')}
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
                  <Label htmlFor="commissionRate">Taxa de comissão (%)</Label>
                  <PercentInput
                    id="commissionRate"
                    {...form.register('commissionRate', { valueAsNumber: true })}
                    aria-invalid={Boolean(form.formState.errors.commissionRate)}
                  />
                  {form.formState.errors.commissionRate ? (
                    <p className="text-sm text-destructive" role="alert">
                      {form.formState.errors.commissionRate.message}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Atual: {formatCommissionRate(franchisee.commissionRate)}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>

            <CityLinkManager
              franchiseeId={franchisee.id}
              linkedCities={franchisee.cities}
              availableCities={availableCities}
            />

            <div className="flex flex-col-reverse gap-3 border-t border-border/60 pt-2 sm:flex-row">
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
                className="min-h-[44px] shadow-sm sm:flex-1"
                disabled={pending}
              >
                {pending ? 'Salvando…' : 'Salvar alterações'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
