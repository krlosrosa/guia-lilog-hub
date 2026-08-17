'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef } from 'react';

import { patchEstablishmentContactAction } from '~/actions/establishments.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';
import type { ActionResult } from '~/lib/action-result';

import {
  OwnerFormActions,
  OwnerFormSection,
} from '~/features/establishment-owner/owner-step-layout';

import type { EstablishmentTabGroupId } from './establishment-tabs.types';

type TabContactProps = {
  establishment: EstablishmentDetailDto;
  onSaved: (establishment: EstablishmentDetailDto) => void;
  onContinue?: (nextTabId: EstablishmentTabGroupId) => void;
  showContinueActions?: boolean;
};

export function TabContact({
  establishment,
  onSaved,
  onContinue,
  showContinueActions = false,
}: TabContactProps) {
  const router = useRouter();
  const continueAfterSaveRef = useRef(false);
  const [state, formAction, pending] = useActionState<
    ActionResult<EstablishmentDetailDto> | null,
    FormData
  >(patchEstablishmentContactAction.bind(null, establishment.id), null);

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    onSaved(state.data);
    router.refresh();

    if (continueAfterSaveRef.current && onContinue) {
      onContinue('identity');
      continueAfterSaveRef.current = false;
    }
  }, [state, onContinue, onSaved, router]);

  return (
    <OwnerFormSection
      title="Contato"
      badge="required"
      description="Telefone principal é obrigatório para concluir o cadastro."
    >
      <form action={formAction} className="space-y-5" noValidate>
          {state && !state.ok ? (
            <Alert variant="destructive" id="contact-form-error">
              <AlertDescription>{state.error.message}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">
                Telefone principal{' '}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                defaultValue={establishment.phone ?? ''}
                placeholder="(14) 3234-5678"
                className="min-h-[44px]"
                aria-invalid={state && !state.ok ? true : undefined}
                aria-describedby={
                  state && !state.ok ? 'contact-form-error' : undefined
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatsapp">
                WhatsApp{' '}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Input
                id="whatsapp"
                name="whatsapp"
                type="tel"
                inputMode="tel"
                defaultValue={establishment.whatsapp ?? ''}
                placeholder="(14) 99876-5432"
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">
                E-mail{' '}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                defaultValue={establishment.email ?? ''}
                placeholder="contato@seunegocio.com.br"
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="instagramOrSite">
                Instagram ou site{' '}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Input
                id="instagramOrSite"
                name="instagramOrSite"
                type="text"
                defaultValue={establishment.instagramOrSite ?? ''}
                placeholder="@seunegocio"
                className="min-h-[44px]"
              />
            </div>
          </div>

        <OwnerFormActions>
          <Button
            type="submit"
            variant={showContinueActions ? 'outline' : 'default'}
            className="min-h-[44px] rounded-xl sm:min-w-[140px]"
            disabled={pending}
            onClick={() => {
              continueAfterSaveRef.current = false;
            }}
          >
            {pending ? 'Salvando…' : 'Salvar'}
          </Button>
          {showContinueActions ? (
            <Button
              type="submit"
              className="min-h-[44px] rounded-xl sm:min-w-[200px]"
              disabled={pending}
              onClick={() => {
                continueAfterSaveRef.current = true;
              }}
            >
              {pending ? 'Salvando…' : 'Salvar e continuar →'}
            </Button>
          ) : null}
        </OwnerFormActions>
      </form>
    </OwnerFormSection>
  );
}
