'use client';

import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { getCheckoutSessionStatus } from '~/actions/checkout.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
  CHECKOUT_CONFIRMED_REDIRECT_MS,
  CHECKOUT_POLL_INTERVAL_MS,
  CHECKOUT_POLL_TIMEOUT_MS,
  checkoutReturnLiveMessage,
  formatCheckoutBillingTypeLabel,
  isTerminalCheckoutStatus,
  resolveCheckoutReturnDisplayState,
} from '~/features/owner-billing/checkout-return.helpers';
import {
  clearCheckoutAnalyticsContext,
  mapCheckoutIntentToItemType,
  readCheckoutAnalyticsContext,
  resolveInitialCheckoutResult,
} from '~/features/owner-billing/checkout-analytics.helpers';
import type {
  CheckoutReturnKind,
  CheckoutSessionStatusDto,
} from '~/features/owner-billing/checkout.types';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

type CheckoutReturnViewProps = {
  sessionId: string;
  returnKind: CheckoutReturnKind;
  initialStatus: CheckoutSessionStatusDto;
};

export function CheckoutReturnView({
  sessionId,
  returnKind,
  initialStatus,
}: CheckoutReturnViewProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [pollError, setPollError] = useState<string | null>(null);
  const pollStartedAtRef = useRef<number | null>(null);
  const completionTrackedRef = useRef(false);
  const returnTrackedRef = useRef(false);

  const displayState = resolveCheckoutReturnDisplayState({
    returnKind,
    status: status.status,
    pollTimedOut,
  });

  const liveMessage = checkoutReturnLiveMessage(displayState);
  const billingLabel = formatCheckoutBillingTypeLabel(status.billingType);

  useEffect(() => {
    if (returnTrackedRef.current) {
      return;
    }

    returnTrackedRef.current = true;
    track('owner_checkout_returned', {
      checkout_result: resolveInitialCheckoutResult({
        returnKind,
        status: initialStatus.status,
      }),
    });
  }, [returnKind, initialStatus.status]);

  useEffect(() => {
    if (returnKind !== 'sucesso') {
      return;
    }

    if (isTerminalCheckoutStatus(initialStatus.status)) {
      return;
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    pollStartedAtRef.current = Date.now();

    async function poll() {
      if (cancelled) {
        return;
      }

      if (Date.now() - pollStartedAtRef.current >= CHECKOUT_POLL_TIMEOUT_MS) {
        setPollTimedOut(true);
        return;
      }

      const result = await getCheckoutSessionStatus({ sessionId });

      if (cancelled) {
        return;
      }

      if (!result.ok) {
        setPollError(result.error.message);
        return;
      }

      setStatus(result.data);

      if (isTerminalCheckoutStatus(result.data.status)) {
        return;
      }

      pollTimer = setTimeout(() => {
        void poll();
      }, CHECKOUT_POLL_INTERVAL_MS);
    }

    pollTimer = setTimeout(() => {
      void poll();
    }, CHECKOUT_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (pollTimer) {
        clearTimeout(pollTimer);
      }
    };
  }, [returnKind, sessionId, initialStatus.status]);

  useEffect(() => {
    if (
      displayState !== 'confirmed' ||
      completionTrackedRef.current
    ) {
      return;
    }

    completionTrackedRef.current = true;

    const analyticsContext = readCheckoutAnalyticsContext(sessionId);
    const itemType =
      analyticsContext?.item_type ?? mapCheckoutIntentToItemType(status.intent);
    const value = analyticsContext?.value ?? 0;

    track('owner_checkout_completed', {
      billing_type: status.billingType === 'PIX' ? 'pix' : 'card',
      item_type: itemType,
      value,
    });
    clearCheckoutAnalyticsContext(sessionId);
  }, [displayState, sessionId, status.billingType, status.intent]);

  useEffect(() => {
    if (displayState !== 'confirmed') {
      return;
    }

    const redirectTimer = setTimeout(() => {
      router.push('/assinaturas');
    }, CHECKOUT_CONFIRMED_REDIRECT_MS);

    return () => {
      clearTimeout(redirectTimer);
    };
  }, [displayState, router]);

  const title = useMemo(() => {
    switch (displayState) {
      case 'confirmed':
        return 'Assinatura confirmada';
      case 'canceled':
        return 'Pagamento cancelado';
      case 'expired':
        return 'Sessão expirada';
      case 'failed':
        return 'Pagamento não concluído';
      case 'poll-timeout':
        return 'Pagamento ainda em processamento';
      default:
        return 'Pagamento em processamento';
    }
  }, [displayState]);

  return (
    <div
      className="dashboard-enter mx-auto max-w-2xl space-y-6"
      data-testid="checkout-return-view"
    >
      <Card className="space-y-6 rounded-2xl p-6 shadow-sm">
        <div className="space-y-2 text-center">
          <ReturnStateIcon displayState={displayState} />
          <h1 className="text-xl font-bold text-foreground">{title}</h1>
          <p
            aria-live="polite"
            className="text-sm text-muted-foreground"
            data-testid={`checkout-return-${displayState}`}
          >
            {liveMessage}
          </p>
        </div>

        {pollError ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{pollError}</AlertDescription>
          </Alert>
        ) : null}

        {displayState === 'processing' ? (
          <p className="text-center text-xs text-muted-foreground">
            Estamos aguardando a confirmação do Asaas. Isso costuma levar poucos
            segundos; pagamentos via Pix podem demorar um pouco mais.
          </p>
        ) : null}

        {displayState === 'confirmed' ? (
          <div
            className="rounded-xl border border-[var(--color-success-default)]/30 bg-[var(--color-success-surface)] p-4 text-center text-sm text-[var(--color-success-foreground)]"
            role="status"
          >
            <p className="font-semibold">Sua assinatura está ativa.</p>
            {billingLabel ? (
              <p className="mt-1 text-xs">
                Forma de pagamento: <strong>{billingLabel}</strong>
              </p>
            ) : null}
          </div>
        ) : null}

        {(displayState === 'canceled' || displayState === 'expired') ? (
          <p className="text-center text-sm text-muted-foreground">
            Nenhum valor foi cobrado. Você pode iniciar uma nova contratação
            quando quiser.
          </p>
        ) : null}

        {displayState === 'poll-timeout' ? (
          <p className="text-center text-sm text-muted-foreground">
            Se você pagou via Pix, a confirmação pode levar alguns minutos. Volte
            em Minhas Assinaturas para acompanhar — avisaremos quando estiver
            ativa.
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          {displayState === 'confirmed' ? (
            <Button asChild className="min-h-[44px] rounded-xl">
              <Link href="/assinaturas">
                Ir para Minhas Assinaturas
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}

          {displayState === 'poll-timeout' ? (
            <Button asChild className="min-h-[44px] rounded-xl">
              <Link href="/assinaturas">Acompanhar em Minhas Assinaturas</Link>
            </Button>
          ) : null}

          {(displayState === 'canceled' ||
            displayState === 'expired' ||
            displayState === 'failed') ? (
            <Button asChild className="min-h-[44px] rounded-xl">
              <Link href="/assinaturas">
                Tentar novamente
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}

          <Button
            asChild
            variant="secondary"
            className="min-h-[44px] rounded-xl"
          >
            <Link href="/assinaturas">Voltar para assinaturas</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}

function ReturnStateIcon({
  displayState,
}: {
  displayState: ReturnType<typeof resolveCheckoutReturnDisplayState>;
}) {
  if (displayState === 'confirmed') {
    return (
      <CheckCircle2
        className="mx-auto h-12 w-12 text-[var(--color-success-default)]"
        aria-hidden="true"
      />
    );
  }

  if (
    displayState === 'canceled' ||
    displayState === 'expired' ||
    displayState === 'failed'
  ) {
    return (
      <XCircle
        className="mx-auto h-12 w-12 text-[var(--color-error-default)]"
        aria-hidden="true"
      />
    );
  }

  if (displayState === 'poll-timeout') {
    return (
      <Clock3
        className="mx-auto h-12 w-12 text-[var(--color-warning-default)]"
        aria-hidden="true"
      />
    );
  }

  return (
    <Loader2
      className={cn(
        'mx-auto h-12 w-12 text-primary motion-safe:animate-spin',
        'motion-reduce:animate-none',
      )}
      aria-hidden="true"
    />
  );
}
