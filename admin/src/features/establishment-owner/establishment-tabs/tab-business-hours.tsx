'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { patchEstablishmentHours } from '~/actions/establishments.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
  AiSuggestionDialog,
  AiSuggestionTriggerButton,
} from '~/features/establishment-owner/ai-suggestion/ai-suggestion-dialog';
import { applyHoursSuggestionToEditorState } from '~/features/establishment-owner/ai-suggestion/ai-suggestion.helpers';
import { HoursSuggestionPreview } from '~/features/establishment-owner/ai-suggestion/hours-suggestion-preview';
import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';
import type { BusinessHours } from '~/features/establishment-owner/establishment.types';
import {
  OwnerFormActions,
  OwnerFormSection,
} from '~/features/establishment-owner/owner-step-layout';
import { BusinessHoursEditor } from '~/features/establishment-owner/establishment-tabs/business-hours-editor';
import {
  businessHoursValidationMessage,
  parseBusinessHoursToEditorState,
  serializeBusinessHoursEditorState,
  validateBusinessHoursEditorState,
  type BusinessHoursEditorState,
} from '~/features/establishment-owner/establishment-tabs/business-hours.helpers';

import type { EstablishmentTabGroupId } from './establishment-tabs.types';

type HoursAiSuggestionPreview = {
  businessHours: BusinessHours;
  editorState: BusinessHoursEditorState;
};

type TabBusinessHoursProps = {
  establishment: EstablishmentDetailDto;
  hoursState: BusinessHoursEditorState;
  onHoursStateChange: (state: BusinessHoursEditorState) => void;
  onSaved: (establishment: EstablishmentDetailDto) => void;
  onContinue?: (nextTabId: EstablishmentTabGroupId) => void;
  showContinueActions?: boolean;
};

export function TabBusinessHours({
  establishment,
  hoursState,
  onHoursStateChange,
  onSaved,
  onContinue,
  showContinueActions = false,
}: TabBusinessHoursProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [continueAfterSave, setContinueAfterSave] = useState(false);
  const [aiDialogOpen, setAiDialogOpen] = useState(false);

  const handleSave = async (shouldContinue: boolean) => {
    setPending(true);
    setErrorMessage(null);

    try {
      const validationMessage = validateBusinessHoursEditorState(hoursState);
      if (validationMessage) {
        setErrorMessage(validationMessage);
        return;
      }

      const result = await patchEstablishmentHours({
        establishmentId: establishment.id,
        businessHours: serializeBusinessHoursEditorState(hoursState),
      });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      onSaved(result.data);
      onHoursStateChange(
        parseBusinessHoursToEditorState(result.data.businessHours),
      );
      router.refresh();

      if (shouldContinue && onContinue) {
        onContinue('contact');
      }
    } catch (error) {
      setErrorMessage(businessHoursValidationMessage(error));
    } finally {
      setPending(false);
      setContinueAfterSave(false);
    }
  };

  return (
    <OwnerFormSection
      title="Horário de atendimento"
      badge="optional"
      description="Marque dias fechados ou adicione intervalos de funcionamento."
    >
      <div className="mb-4 flex flex-wrap items-center justify-end">
        <AiSuggestionTriggerButton
          label="Sugerir horário com IA"
          disabled={pending}
          onClick={() => setAiDialogOpen(true)}
        />
      </div>

      <BusinessHoursEditor
        value={hoursState}
        onChange={onHoursStateChange}
        disabled={pending}
      />

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <OwnerFormActions className="mt-0 border-t-0 pt-0">
        <Button
          type="button"
          variant={showContinueActions ? 'outline' : 'default'}
          className="min-h-[44px] rounded-xl sm:min-w-[160px]"
          disabled={pending}
          onClick={() => {
            void handleSave(false);
          }}
        >
          {pending && !continueAfterSave ? 'Salvando…' : 'Salvar horário'}
        </Button>
        {showContinueActions ? (
          <Button
            type="button"
            className="min-h-[44px] rounded-xl sm:min-w-[200px]"
            disabled={pending}
            onClick={() => {
              setContinueAfterSave(true);
              void handleSave(true);
            }}
          >
            {pending && continueAfterSave ? 'Salvando…' : 'Salvar e continuar →'}
          </Button>
        ) : null}
      </OwnerFormActions>

      <AiSuggestionDialog<HoursAiSuggestionPreview>
        open={aiDialogOpen}
        onOpenChange={setAiDialogOpen}
        establishmentId={establishment.id}
        field="hours"
        title="Sugerir horário de funcionamento"
        description="Descreva quando seu negócio abre e fecha. Você poderá revisar a grade antes de aplicar."
        promptPlaceholder="Ex.: seg–sex 9–18, sábado até 12h, domingo fechado"
        onAccept={(suggestion) => {
          onHoursStateChange(suggestion.editorState);
        }}
        extractSuggestion={(response) => {
          if (response.field !== 'hours') {
            return null;
          }
          return {
            businessHours: response.suggestion.businessHours,
            editorState: applyHoursSuggestionToEditorState(
              response.suggestion.businessHours,
            ),
          };
        }}
        renderPreview={(_response, { preview }) =>
          preview ? <HoursSuggestionPreview value={preview.editorState} /> : null
        }
      />
    </OwnerFormSection>
  );
}
