'use client';

import { AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';

import { createEstablishmentAction } from '~/actions/establishments.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import type { EstablishmentDto } from '~/features/establishment-owner/establishment.types';
import { buildEstablishmentEditorHref } from '~/features/establishment-owner/establishment-tabs/establishment-tabs.helpers';
import {
  OwnerFormActions,
  OwnerFormSection,
  OwnerInfoBanner,
  OwnerJourneyHeader,
  OwnerStepPanel,
} from '~/features/establishment-owner/owner-step-layout';
import type { ActionResult } from '~/lib/action-result';

type EstablishmentNameFormProps = {
  cityName: string;
  stateCode: string;
  cancelHref: string;
};

export function EstablishmentNameForm({
  cityName,
  stateCode,
  cancelHref,
}: EstablishmentNameFormProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    ActionResult<EstablishmentDto> | null,
    FormData
  >(createEstablishmentAction, null);

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    router.replace(buildEstablishmentEditorHref(state.data.id, 'profile'));
  }, [state, router]);

  return (
    <div className="dashboard-enter mx-auto max-w-xl space-y-6">
      <OwnerJourneyHeader
        eyebrow="Novo estabelecimento"
        step={1}
        totalSteps={5}
        stepLabels={['Nome', 'Identidade', 'Mídia', 'Perfil', 'Horário e contato']}
        title="Como se chama seu negócio?"
        description="Comece só com o nome — leva menos de 10 segundos. Depois você completa fotos, endereço e horário no seu tempo."
      />

      <OwnerInfoBanner>
        <AlertCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Depois de salvar, seu estabelecimento já aparece na lista. Você pode
          voltar e completar as demais informações quando puder.
        </p>
      </OwnerInfoBanner>

      <OwnerStepPanel>
        <form action={formAction} className="space-y-6" noValidate>
          {state && !state.ok ? (
            <Alert variant="destructive" id="establishment-name-error">
              <AlertDescription>{state.error.message}</AlertDescription>
            </Alert>
          ) : null}

          <OwnerFormSection
            title="Nome do estabelecimento"
            badge="required"
            description="Use o nome que seus clientes reconhecem na rua."
          >
            <Input
              id="name"
              name="name"
              type="text"
              autoFocus
              required
              placeholder="Ex.: Padaria do Carlos"
              className="min-h-[52px] text-lg"
              aria-label="Nome do estabelecimento"
              aria-invalid={state && !state.ok ? true : undefined}
              aria-describedby={
                state && !state.ok
                  ? 'establishment-name-error'
                  : 'establishment-name-hint'
              }
            />
            <p
              id="establishment-name-hint"
              className="text-xs text-muted-foreground"
            >
              Você pode alterar o nome depois, a qualquer momento.
            </p>
          </OwnerFormSection>

          <OwnerFormSection title="Cidade de operação">
            <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-foreground">
              <CityContextChip
                cityName={cityName}
                stateCode={stateCode}
                className="mb-2"
              />
              <p className="text-xs text-muted-foreground">
                Definida pelo endereço de acesso (não editável).
              </p>
            </div>
          </OwnerFormSection>

          <OwnerFormActions>
            <Button
              asChild
              variant="outline"
              className="min-h-[44px] rounded-xl sm:min-w-[140px]"
            >
              <Link href={cancelHref}>Voltar</Link>
            </Button>
            <Button
              type="submit"
              className="min-h-[48px] rounded-xl sm:min-w-[200px]"
              disabled={pending}
            >
              {pending ? 'Criando…' : 'Criar estabelecimento'}
            </Button>
          </OwnerFormActions>
        </form>
      </OwnerStepPanel>
    </div>
  );
}
