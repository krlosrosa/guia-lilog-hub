'use client';

import { Sparkles } from 'lucide-react';
import {
  useCallback,
  useId,
  useState,
  useTransition,
  type ReactNode,
} from 'react';

import { suggestEstablishmentField } from '~/actions/establishment-ai.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import type {
  SuggestEstablishmentFieldResponse,
  SuggestField,
} from '~/features/establishment-owner/ai-suggestion/ai-suggestion.types';

type AiSuggestionDialogProps<TSuggestion> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  establishmentId: string;
  field: SuggestField;
  title: string;
  description: string;
  promptPlaceholder: string;
  acceptLabel?: string;
  onAccept: (suggestion: TSuggestion) => void;
  renderPreview: (
    response: SuggestEstablishmentFieldResponse,
    helpers: {
      updatePreview: (updater: (current: TSuggestion) => TSuggestion) => void;
      preview: TSuggestion;
    },
  ) => ReactNode;
  extractSuggestion: (
    response: SuggestEstablishmentFieldResponse,
  ) => TSuggestion | null;
};

export function AiSuggestionDialog<TSuggestion>({
  open,
  onOpenChange,
  establishmentId,
  field,
  title,
  description,
  promptPlaceholder,
  acceptLabel = 'Aplicar sugestão',
  onAccept,
  renderPreview,
  extractSuggestion,
}: AiSuggestionDialogProps<TSuggestion>) {
  const promptId = useId();
  const [prompt, setPrompt] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [response, setResponse] = useState<SuggestEstablishmentFieldResponse | null>(
    null,
  );
  const [preview, setPreview] = useState<TSuggestion | null>(null);
  const [isPending, startTransition] = useTransition();

  const resetState = useCallback(() => {
    setPrompt('');
    setErrorMessage(null);
    setResponse(null);
    setPreview(null);
  }, []);

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetState();
    }
    onOpenChange(nextOpen);
  };


  const handleGenerate = () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setErrorMessage('Descreva o que você quer antes de gerar a sugestão.');
      return;
    }

    setErrorMessage(null);
    startTransition(async () => {
      const result = await suggestEstablishmentField({
        establishmentId,
        field,
        prompt: trimmed,
      });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        setResponse(null);
        setPreview(null);
        return;
      }

      const extracted = extractSuggestion(result.data);
      setResponse(result.data);
      setPreview(extracted);
    });
  };

  const handleAccept = () => {
    if (!preview) {
      return;
    }

    onAccept(preview);
    handleDialogOpenChange(false);
  };

  const updatePreview = (updater: (current: TSuggestion) => TSuggestion) => {
    setPreview((current) => (current ? updater(current) : current));
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent
        className="max-w-lg"
        data-testid="ai-suggestion-dialog"
        onPointerDownOutside={(event) => {
          if (isPending) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={promptId}>Descreva em texto livre</Label>
            <Textarea
              id={promptId}
              data-testid="ai-suggestion-prompt"
              rows={3}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder={promptPlaceholder}
              disabled={isPending}
              className="min-h-[88px]"
            />
          </div>

          {errorMessage ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {response && preview
            ? renderPreview(response, { updatePreview, preview })
            : null}

          {isPending ? (
            <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
              Gerando sugestão…
            </p>
          ) : null}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            disabled={isPending}
            onClick={() => handleDialogOpenChange(false)}
          >
            Descartar
          </Button>
          {preview ? (
            <Button
              type="button"
              className="min-h-[44px]"
              disabled={isPending}
              data-testid="ai-suggestion-accept"
              onClick={handleAccept}
            >
              {acceptLabel}
            </Button>
          ) : (
            <Button
              type="button"
              className="min-h-[44px]"
              disabled={isPending}
              data-testid="ai-suggestion-generate"
              onClick={handleGenerate}
            >
              <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
              {isPending ? 'Gerando…' : 'Gerar sugestão'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type AiSuggestionTriggerButtonProps = {
  onClick: () => void;
  label: string;
  disabled?: boolean;
};

export function AiSuggestionTriggerButton({
  onClick,
  label,
  disabled = false,
}: AiSuggestionTriggerButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-[44px] rounded-xl"
      disabled={disabled}
      data-testid="ai-suggestion-trigger"
      onClick={onClick}
    >
      <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
      {label}
    </Button>
  );
}
