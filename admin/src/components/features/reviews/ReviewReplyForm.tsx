'use client';

import { Loader2 } from 'lucide-react';
import { useActionState, useEffect, useId, useState } from 'react';

import {
  submitReviewReplyAction,
  updateReviewReplyAction,
} from '~/actions/reviews.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import { REVIEW_REPLY_MAX_LENGTH } from '~/features/reviews/review.helpers';
import type { ReviewDto } from '~/features/reviews/review.types';
import type { ActionResult } from '~/lib/action-result';

type ReviewReplyFormProps = {
  establishmentId: string;
  review: ReviewDto;
  mode: 'create' | 'edit';
  onSuccess?: (review: ReviewDto) => void;
  onCancel?: () => void;
};

export function ReviewReplyForm({
  establishmentId,
  review,
  mode,
  onSuccess,
  onCancel,
}: ReviewReplyFormProps) {
  const textareaId = useId();
  const errorId = `${textareaId}-error`;
  const [replyText, setReplyText] = useState(review.replyText ?? '');

  const action = mode === 'create' ? submitReviewReplyAction : updateReviewReplyAction;

  const [state, formAction, pending] = useActionState<
    ActionResult<ReviewDto> | null,
    FormData
  >(action, null);

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    onSuccess?.(state.data);
  }, [state, onSuccess]);

  const fieldError = state && !state.ok ? state.error.message : null;
  const isOverLimit = replyText.length > REVIEW_REPLY_MAX_LENGTH;

  return (
    <form action={formAction} className="space-y-3" data-testid="review-reply-form">
      <input type="hidden" name="establishmentId" value={establishmentId} />
      <input type="hidden" name="reviewId" value={review.id} />

      <div className="space-y-2">
        <Label htmlFor={textareaId}>
          {mode === 'create' ? 'Sua resposta pública' : 'Editar resposta'}
        </Label>
        <Textarea
          id={textareaId}
          name="replyText"
          value={replyText}
          onChange={(event) => setReplyText(event.target.value)}
          rows={4}
          aria-invalid={Boolean(fieldError) || isOverLimit}
          aria-describedby={fieldError ? errorId : undefined}
          className="min-h-[120px] resize-y"
          disabled={pending}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <p>
            Sua resposta será exibida publicamente na vitrine quando essa
            funcionalidade estiver disponível.
          </p>
          <span aria-live="polite">
            {replyText.length}/{REVIEW_REPLY_MAX_LENGTH}
          </span>
        </div>
      </div>

      {fieldError ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription id={errorId}>{fieldError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="min-h-[44px]"
          disabled={pending || replyText.trim().length === 0 || isOverLimit}
        >
          {pending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Enviando...
            </>
          ) : mode === 'create' ? (
            'Publicar resposta'
          ) : (
            'Salvar alterações'
          )}
        </Button>
        {onCancel ? (
          <Button
            type="button"
            variant="secondary"
            className="min-h-[44px]"
            onClick={onCancel}
            disabled={pending}
          >
            Cancelar
          </Button>
        ) : null}
      </div>
    </form>
  );
}
