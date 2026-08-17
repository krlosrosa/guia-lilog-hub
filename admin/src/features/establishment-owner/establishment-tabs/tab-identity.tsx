'use client';

import { Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';

import { patchEstablishmentIdentityAction } from '~/actions/establishments.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import {
  AiSuggestionDialog,
} from '~/features/establishment-owner/ai-suggestion/ai-suggestion-dialog';
import { DescriptionSuggestionPreview } from '~/features/establishment-owner/ai-suggestion/description-suggestion-preview';
import type { DescriptionSuggestion } from '~/features/establishment-owner/ai-suggestion/ai-suggestion.types';
import {
  ESTABLISHMENT_SLUG_DUPLICATE_REASON,
  type EstablishmentDetailDto,
} from '~/features/establishment-owner/establishment.types';
import type { ActionResult } from '~/lib/action-result';
import { cn } from '~/lib/utils';

import {
  DESCRIPTION_MAX_LENGTH,
  isValidSlugFormat,
  suggestSlugFromName,
} from './identity.helpers';
import type { EstablishmentTabGroupId } from './establishment-tabs.types';
import { OwnerFormActions } from '~/features/establishment-owner/owner-step-layout';

type TabIdentityProps = {
  establishment: EstablishmentDetailDto;
  slugPrefix: string;
  onSaved: (establishment: EstablishmentDetailDto) => void;
  onContinue: (nextTabId: EstablishmentTabGroupId) => void;
};

function TabIdentityForm({
  establishment,
  slugPrefix,
  onSaved,
  onContinue,
}: TabIdentityProps) {
  const router = useRouter();
  const [name, setName] = useState(establishment.name);
  const [slug, setSlug] = useState(establishment.slug);
  const [description, setDescription] = useState(establishment.description ?? '');
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const continueAfterSaveRef = useRef(false);
  const [state, formAction, pending] = useActionState<
    ActionResult<EstablishmentDetailDto> | null,
    FormData
  >(patchEstablishmentIdentityAction.bind(null, establishment.id), null);

  const slugConflict =
    state && !state.ok
      ? state.error.reason === ESTABLISHMENT_SLUG_DUPLICATE_REASON
      : false;
  const slugFormatInvalid = slug.trim().length > 0 && !isValidSlugFormat(slug);


  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    onSaved(state.data);
    router.refresh();

    if (continueAfterSaveRef.current) {
      onContinue('media');
      continueAfterSaveRef.current = false;
    }
  }, [state, onSaved, onContinue, router]);

  return (
    <section
      role="tabpanel"
      id="panel-identidade"
      aria-labelledby="tab-identidade"
      className="tabpanel-enter"
    >
      <form action={formAction} className="space-y-6" noValidate>
        {state && !state.ok ? (
          <Alert variant="destructive" id="identity-form-error">
            <AlertDescription>{state.error.message}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">
              Nome <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              name="name"
              type="text"
              required
              value={name}
              className="min-h-[44px]"
              aria-invalid={state && !state.ok && !slugConflict ? true : undefined}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="slug">Link na web</Label>
              <button
                type="button"
                className="text-xs font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-50"
                disabled={pending || !name.trim()}
                onClick={() => {
                  const suggested = suggestSlugFromName(name);
                  if (suggested) {
                    setSlug(suggested);
                  }
                }}
              >
                Gerar do nome
              </button>
            </div>
            <div className="flex overflow-hidden rounded-lg border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
              <span className="hidden shrink-0 border-r border-border bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground lg:inline">
                {slugPrefix}
              </span>
              <Input
                id="slug"
                name="slug"
                type="text"
                value={slug}
                placeholder="padaria-nova"
                className={cn(
                  'min-h-[44px] rounded-none border-0 shadow-none focus-visible:ring-0',
                  (slugConflict || slugFormatInvalid) && 'text-destructive',
                )}
                aria-invalid={slugConflict || slugFormatInvalid || undefined}
                onChange={(event) => setSlug(event.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground lg:hidden">{slugPrefix}</p>
            {slugConflict ? (
              <p className="text-sm text-destructive" role="alert">
                Este link já está em uso nesta cidade.
              </p>
            ) : slugFormatInvalid ? (
              <p className="text-sm text-destructive" role="alert">
                Use apenas letras minúsculas, números e hífens.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="description">Descrição</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2 text-xs text-primary"
              disabled={pending}
              onClick={() => setAiDialogOpen(true)}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Sugerir com IA
            </Button>
          </div>
          <Textarea
            id="description"
            name="description"
            rows={5}
            maxLength={DESCRIPTION_MAX_LENGTH}
            value={description}
            placeholder="Conte em poucas frases o que faz seu negócio especial…"
            className="min-h-[120px] w-full resize-y"
            onChange={(event) => setDescription(event.target.value)}
          />
          <p className="text-right text-xs text-muted-foreground">
            {description.length}/{DESCRIPTION_MAX_LENGTH}
          </p>
        </div>

        <OwnerFormActions>
          <Button
            type="submit"
            variant="outline"
            className="min-h-[44px] rounded-xl"
            disabled={pending || slugFormatInvalid}
            onClick={() => {
              continueAfterSaveRef.current = false;
            }}
          >
            {pending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button
            type="submit"
            className="min-h-[44px] rounded-xl"
            disabled={pending || slugFormatInvalid}
            onClick={() => {
              continueAfterSaveRef.current = true;
            }}
          >
            {pending ? 'Salvando…' : 'Salvar e continuar →'}
          </Button>
        </OwnerFormActions>
      </form>

      <AiSuggestionDialog<DescriptionSuggestion>
        open={aiDialogOpen}
        onOpenChange={setAiDialogOpen}
        establishmentId={establishment.id}
        field="description"
        title="Sugerir descrição"
        description="Descreva seu negócio em texto livre. Você poderá revisar e editar antes de aplicar."
        promptPlaceholder="Ex.: padaria artesanal no centro, pães frescos todos os dias"
        onAccept={(suggestion) => {
          setDescription(suggestion.description);
        }}
        extractSuggestion={(response) =>
          response.field === 'description' ? response.suggestion : null
        }
        renderPreview={(_response, { preview, updatePreview }) =>
          preview ? (
            <DescriptionSuggestionPreview
              value={preview.description}
              onChange={(value) =>
                updatePreview((current) => ({ ...current, description: value }))
              }
            />
          ) : null
        }
      />
    </section>
  );
}

function tabIdentityRemountKey(establishment: EstablishmentDetailDto): string {
  return [
    establishment.id,
    establishment.name,
    establishment.slug,
    establishment.description ?? '',
  ].join('\u0000');
}

export function TabIdentity(props: TabIdentityProps) {
  return (
    <TabIdentityForm
      key={tabIdentityRemountKey(props.establishment)}
      {...props}
    />
  );
}
