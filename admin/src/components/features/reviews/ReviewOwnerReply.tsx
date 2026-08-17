import type { ReactNode } from 'react';

import { formatReviewDate } from '~/features/reviews/review.helpers';
import { cn } from '~/lib/utils';

type ReviewOwnerReplyProps = {
  replyText: string;
  repliedAt: string | null;
  replyUpdatedAt: string | null;
  actions?: ReactNode;
  className?: string;
};

function resolveReplyDateLabel(
  repliedAt: string | null,
  replyUpdatedAt: string | null,
): string | null {
  if (replyUpdatedAt) {
    return `Atualizada em ${formatReviewDate(replyUpdatedAt)}`;
  }

  if (repliedAt) {
    return `Publicada em ${formatReviewDate(repliedAt)}`;
  }

  return null;
}

export function ReviewOwnerReply({
  replyText,
  repliedAt,
  replyUpdatedAt,
  actions,
  className,
}: ReviewOwnerReplyProps) {
  const dateLabel = resolveReplyDateLabel(repliedAt, replyUpdatedAt);

  return (
    <section
      className={cn(
        'rounded-lg border border-primary/15 bg-[color-mix(in_srgb,var(--color-primary-muted)_28%,transparent)] p-3',
        className,
      )}
      data-component="ReviewOwnerReply"
      aria-label="Resposta do estabelecimento"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
            Sua resposta
          </p>
          {dateLabel ? (
            <p className="mt-0.5 text-[10px] text-muted-foreground">{dateLabel}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-1.5">{actions}</div> : null}
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-foreground">{replyText}</p>
      <p className="mt-1.5 text-[10px] text-muted-foreground">
        Esta resposta será exibida publicamente na vitrine quando essa funcionalidade
        estiver disponível.
      </p>
    </section>
  );
}
