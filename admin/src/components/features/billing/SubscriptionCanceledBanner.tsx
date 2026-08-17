'use client';

import { ArrowRight, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { formatBillingDate } from '~/features/owner-billing/owner-billing.helpers';

type SubscriptionCanceledBannerProps = {
  paidUntil: string | null;
  subscribeHref: string;
};

export function SubscriptionCanceledBanner({
  paidUntil,
  subscribeHref,
}: SubscriptionCanceledBannerProps) {
  const formattedPaidUntil = formatBillingDate(paidUntil);

  return (
    <Alert
      variant="default"
      className="border-[var(--color-success-default)]/30 bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]"
      role="status"
      aria-live="polite"
      data-testid="subscription-canceled-banner"
    >
      <CheckCircle2 className="h-5 w-5 text-[var(--color-success-default)]" />
      <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <strong>Assinatura cancelada.</strong> Nenhuma cobrança nova será feita.
          {formattedPaidUntil ? (
            <>
              {' '}
              Seu acesso continua até <strong>{formattedPaidUntil}</strong>.
            </>
          ) : (
            <> Seu acesso foi encerrado.</>
          )}
        </p>
        <Button
          asChild
          size="sm"
          className="min-h-[44px] shrink-0 rounded-lg text-xs font-bold shadow-sm"
        >
          <Link href={subscribeHref}>
            Assinar novamente
            <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </AlertDescription>
    </Alert>
  );
}
