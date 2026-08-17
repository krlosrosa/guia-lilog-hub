'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import {
  registerLinkedCinema,
  registerStandaloneCinema,
} from '~/actions/cinema-agenda/cinema-agenda.actions';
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
import { CINEMA_ALREADY_EXISTS_REASON, CINEMA_PROGRAMMING_URL_INVALID_REASON } from '~/features/cinema-agenda/cinema-agenda-reason-messages';
import type { CinemaRegistrationEstablishmentOption } from '~/features/cinema-agenda/cinema-agenda.types';
import { buildCinemaAgendaQueryString } from '~/features/cinema-agenda/load-cinema-agenda-context';
import { cn } from '~/lib/utils';

const registrationModeSchema = z.enum(['establishment', 'standalone']);

const adorocinemaProgrammingUrlSchema = z
  .string()
  .trim()
  .url('Informe uma URL válida (http ou https).')
  .max(2048)
  .refine(
    (value) =>
      /adorocinema\.com\/programacao\/cinema-[A-Za-z0-9]+/i.test(value),
    'Informe o link de programação do AdoroCinema (adorocinema.com/programacao/cinema-XXXX).',
  );

const programmingUrlFieldSchema = z.object({
  programmingUrl: adorocinemaProgrammingUrlSchema,
});

const standaloneSchema = programmingUrlFieldSchema.extend({
  mode: z.literal('standalone'),
  name: z.string().trim().min(1, 'Informe o nome do cinema.').max(200),
  addressLine: z.string().trim().max(500).optional(),
});

const establishmentSchema = programmingUrlFieldSchema.extend({
  mode: z.literal('establishment'),
  establishmentId: z.string().uuid('Selecione um estabelecimento.'),
});

const cinemaRegistrationSchema = z.discriminatedUnion('mode', [
  standaloneSchema,
  establishmentSchema,
]);

type CinemaRegistrationFormValues = z.infer<typeof cinemaRegistrationSchema>;

type CinemaRegistrationFormProps = {
  cityId: string;
  cityLabel: string;
  weekStart?: string;
  establishments: CinemaRegistrationEstablishmentOption[];
};

export function CinemaRegistrationForm({
  cityId,
  cityLabel,
  weekStart,
  establishments,
}: CinemaRegistrationFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const establishmentModeDisabled = establishments.length === 0;

  const defaultMode = establishmentModeDisabled ? 'standalone' : 'establishment';

  const form = useForm<CinemaRegistrationFormValues>({
    resolver: zodResolver(cinemaRegistrationSchema),
    defaultValues: {
      mode: defaultMode,
      establishmentId: establishments[0]?.establishmentId ?? '',
      name: '',
      addressLine: '',
      programmingUrl: '',
    },
  });

  const mode = form.watch('mode');
  const listHref = `/agenda-cinema?${buildCinemaAgendaQueryString(cityId, weekStart)}`;

  const establishmentOptions = useMemo(
    () =>
      establishments.map((item) => ({
        value: item.establishmentId,
        label: item.name,
      })),
    [establishments],
  );

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);

    startTransition(async () => {
      const result =
        values.mode === 'establishment'
          ? await registerLinkedCinema({
              cityId,
              establishmentId: values.establishmentId,
              programmingUrl: values.programmingUrl,
            })
          : await registerStandaloneCinema({
              cityId,
              name: values.name,
              addressLine: values.addressLine || null,
              programmingUrl: values.programmingUrl,
            });

      if (!result.ok) {
        if (result.error.reason === CINEMA_ALREADY_EXISTS_REASON) {
          if (values.mode === 'standalone') {
            form.setError('name', { message: result.error.message });
          } else {
            form.setError('establishmentId', { message: result.error.message });
          }
          return;
        }

        if (result.error.reason === CINEMA_PROGRAMMING_URL_INVALID_REASON) {
          form.setError('programmingUrl', { message: result.error.message });
          return;
        }

        setServerError(result.error.message);
        return;
      }

      router.push(listHref);
      router.refresh();
    });
  });

  return (
    <form
      className="space-y-6"
      onSubmit={onSubmit}
      data-testid="cinema-registration-form"
      noValidate
    >
      <fieldset className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <legend className="px-1 text-sm font-semibold">Tipo de vínculo</legend>
        <div className="mt-4 space-y-3">
          <label
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors',
              mode === 'establishment'
                ? 'border-primary bg-primary/5'
                : 'border-border hover:bg-muted/40',
              establishmentModeDisabled && 'cursor-not-allowed opacity-60',
            )}
          >
            <input
              type="radio"
              name="registration-mode"
              value="establishment"
              checked={mode === 'establishment'}
              disabled={establishmentModeDisabled || pending}
              onChange={() => {
                form.setValue('mode', 'establishment');
                form.clearErrors();
              }}
              className="mt-1"
            />
            <div>
              <span className="text-sm font-medium">Estabelecimento existente</span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Cinema já cadastrado no guia desta cidade.
              </p>
              {establishmentModeDisabled ? (
                <p className="mt-1 text-xs text-[var(--color-warning-foreground)]">
                  Não há estabelecimentos nesta cidade — use o modo avulso.
                </p>
              ) : null}
            </div>
          </label>

          <label
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors',
              mode === 'standalone'
                ? 'border-primary bg-primary/5'
                : 'border-border hover:bg-muted/40',
            )}
          >
            <input
              type="radio"
              name="registration-mode"
              value="standalone"
              checked={mode === 'standalone'}
              disabled={pending}
              onChange={() => {
                form.setValue('mode', 'standalone');
                form.clearErrors();
              }}
              className="mt-1"
            />
            <div>
              <span className="text-sm font-medium">Cinema avulso</span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Sem perfil no guia — só nome e endereço. Não entra na vitrine nem
                exige dono ou assinatura.
              </p>
            </div>
          </label>
        </div>
      </fieldset>

      <Card>
        <CardContent className="space-y-4 pt-6">
          {mode === 'establishment' ? (
            <div className="space-y-2">
              <Label htmlFor="establishmentId">Estabelecimento</Label>
              <Select
                value={form.watch('establishmentId')}
                onValueChange={(value) => {
                  form.setValue('establishmentId', value, {
                    shouldValidate: true,
                  });
                }}
                disabled={establishmentModeDisabled || pending}
              >
                <SelectTrigger
                  id="establishmentId"
                  className="min-h-[44px]"
                  aria-invalid={
                    mode === 'establishment' &&
                    Boolean(
                      'establishmentId' in form.formState.errors &&
                        form.formState.errors.establishmentId,
                    )
                  }
                  aria-describedby={
                    mode === 'establishment' &&
                    'establishmentId' in form.formState.errors &&
                    form.formState.errors.establishmentId
                      ? 'establishmentId-error'
                      : undefined
                  }
                >
                  <SelectValue placeholder="Selecione um estabelecimento" />
                </SelectTrigger>
                <SelectContent>
                  {establishmentOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {mode === 'establishment' &&
              form.formState.errors.mode === undefined &&
              'establishmentId' in form.formState.errors &&
              form.formState.errors.establishmentId ? (
                <p
                  id="establishmentId-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {form.formState.errors.establishmentId.message}
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="cinema-name">Nome do cinema</Label>
                <Input
                  id="cinema-name"
                  className="min-h-[44px]"
                  disabled={pending}
                  aria-invalid={
                    mode === 'standalone' &&
                    Boolean(
                      'name' in form.formState.errors && form.formState.errors.name,
                    )
                  }
                  aria-describedby={
                    mode === 'standalone' &&
                    'name' in form.formState.errors &&
                    form.formState.errors.name
                      ? 'cinema-name-error'
                      : undefined
                  }
                  {...form.register('name')}
                />
                {mode === 'standalone' &&
                'name' in form.formState.errors &&
                form.formState.errors.name ? (
                  <p
                    id="cinema-name-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {form.formState.errors.name.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="cinema-address">
                  Endereço{' '}
                  <span className="font-normal text-muted-foreground">
                    (opcional)
                  </span>
                </Label>
                <Input
                  id="cinema-address"
                  className="min-h-[44px]"
                  disabled={pending}
                  {...form.register('addressLine')}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <Label htmlFor="programming-url">
              Link de programação (AdoroCinema)
            </Label>
            <Input
              id="programming-url"
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder="https://www.adorocinema.com/programacao/cinema-F0889/"
              className="min-h-[44px] font-mono text-sm"
              disabled={pending}
              aria-invalid={Boolean(form.formState.errors.programmingUrl)}
              aria-describedby={
                form.formState.errors.programmingUrl
                  ? 'programming-url-error'
                  : 'programming-url-help'
              }
              {...form.register('programmingUrl')}
            />
            <p
              id="programming-url-help"
              className="text-xs text-muted-foreground"
            >
              Usado em todas as coletas semanais deste cinema — não será
              necessário colar o link toda semana.
            </p>
            {form.formState.errors.programmingUrl ? (
              <p
                id="programming-url-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {form.formState.errors.programmingUrl.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="rounded-lg border border-[var(--color-info-surface)] bg-[var(--color-info-surface)]/50 p-4 text-sm text-[var(--color-info-foreground)]">
        <p>
          <strong>Cidade:</strong> {cityLabel} — escopo fixo do franqueado.
        </p>
      </div>

      {serverError ? (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" className="min-h-[44px]" disabled={pending}>
          {pending ? 'Salvando…' : 'Salvar cinema'}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px]"
          disabled={pending}
          asChild
        >
          <Link href={listHref}>Cancelar</Link>
        </Button>
      </div>
    </form>
  );
}
