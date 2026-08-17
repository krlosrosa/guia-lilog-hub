'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { patchEstablishmentOwnerMeAction } from '~/actions/establishment-owner.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { resolveOwnerPostLoginRedirect } from '~/features/establishment-owner/google-oauth-redirect';
import type { EstablishmentOwnerMeDto } from '~/features/establishment-owner/establishment-owner.types';
import {
  OwnerFormActions,
  OwnerFormSection,
} from '~/features/establishment-owner/owner-step-layout';
import type { ActionResult } from '~/lib/action-result';

type CompleteProfileFormProps = {
  profile: EstablishmentOwnerMeDto;
  establishmentsTotal: number;
};

export function CompleteProfileForm({
  profile,
  establishmentsTotal,
}: CompleteProfileFormProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    ActionResult<EstablishmentOwnerMeDto> | null,
    FormData
  >(patchEstablishmentOwnerMeAction, null);

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    const destination = resolveOwnerPostLoginRedirect(
      { profileComplete: state.data.profileComplete },
      { total: establishmentsTotal },
    );
    router.replace(destination);
  }, [state, establishmentsTotal, router]);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state && !state.ok ? (
        <Alert variant="destructive" id="complete-profile-error">
          <AlertDescription>{state.error.message}</AlertDescription>
        </Alert>
      ) : null}

      <OwnerFormSection
        title="Conta conectada"
        description="Seu login Google já está vinculado."
      >
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          <p className="font-medium text-foreground">E-mail Google</p>
          <p className="mt-1 text-muted-foreground">{profile.email}</p>
        </div>
      </OwnerFormSection>

      <OwnerFormSection
        title="WhatsApp / telefone"
        badge="required"
        description="Usado apenas para comunicações sobre seus estabelecimentos."
      >
        <div className="space-y-2">
          <Label htmlFor="phone">WhatsApp / telefone</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(14) 99999-8888"
            defaultValue={profile.phone ?? ''}
            required
            className="min-h-[48px]"
            aria-invalid={state && !state.ok ? true : undefined}
            aria-describedby={
              state && !state.ok
                ? 'complete-profile-error'
                : 'complete-profile-phone-hint'
            }
          />
          <p
            id="complete-profile-phone-hint"
            className="text-xs text-muted-foreground"
          >
            Informe um número com DDD para receber avisos importantes.
          </p>
        </div>
      </OwnerFormSection>

      <OwnerFormActions>
        <Button
          type="submit"
          className="min-h-[48px] w-full rounded-xl sm:w-auto sm:min-w-[200px]"
          disabled={pending}
        >
          {pending ? 'Salvando…' : 'Continuar'}
        </Button>
      </OwnerFormActions>
    </form>
  );
}
