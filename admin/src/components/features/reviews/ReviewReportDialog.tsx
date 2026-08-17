'use client';

import { Loader2 } from 'lucide-react';
import { useActionState, useEffect } from 'react';

import { reportReviewAction } from '~/actions/reviews.actions';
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
import { mapReportReasonToAnalytics } from '~/features/reviews/review.helpers';
import type { ReviewDto, ReviewReportDto, ReviewReportReason } from '~/features/reviews/review.types';
import type { ActionResult } from '~/lib/action-result';
import { track } from '~/lib/analytics/track';

const REPORT_REASONS: Array<{
  value: ReviewReportReason;
  label: string;
}> = [
  { value: 'OFFENSIVE', label: 'Conteúdo ofensivo ou discriminatório' },
  { value: 'FAKE_OR_SPAM', label: 'Avaliação falsa ou spam' },
  { value: 'NOT_A_CUSTOMER', label: 'Pessoa não foi cliente' },
  { value: 'OTHER', label: 'Outro motivo' },
];

type ReviewReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  establishmentId: string;
  review: ReviewDto;
  onSuccess?: () => void;
};

export function ReviewReportDialog({
  open,
  onOpenChange,
  establishmentId,
  review,
  onSuccess,
}: ReviewReportDialogProps) {
  const [state, formAction, pending] = useActionState<
    ActionResult<ReviewReportDto> | null,
    FormData
  >(reportReviewAction, null);

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    const reason = state.data.reason as ReviewReportReason;
    track('owner_review_reported', {
      review_report_reason: mapReportReasonToAnalytics(reason),
    });

    onSuccess?.();
    onOpenChange(false);
  }, [state, onSuccess, onOpenChange]);

  const formError = state && !state.ok ? state.error.message : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg"
        data-testid="review-report-dialog"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Denunciar avaliação</DialogTitle>
          <DialogDescription>
            Informe o motivo da denúncia. Nossa equipe analisará o conteúdo sem
            remover a avaliação da listagem.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="establishmentId" value={establishmentId} />
          <input type="hidden" name="reviewId" value={review.id} />

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              Motivo da denúncia
            </legend>
            {REPORT_REASONS.map((option) => (
              <label
                key={option.value}
                className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-border/80 px-3 py-2 text-sm"
              >
                <input
                  type="radio"
                  name="reason"
                  value={option.value}
                  required
                  className="mt-1"
                  disabled={pending}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="report-description">
              Detalhes adicionais (opcional)
            </Label>
            <Textarea
              id="report-description"
              name="description"
              rows={3}
              maxLength={500}
              disabled={pending}
              placeholder="Descreva o contexto, se necessário."
            />
          </div>

          {formError ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="destructive" className="min-h-[44px]" disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Enviando...
                </>
              ) : (
                'Enviar denúncia'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
