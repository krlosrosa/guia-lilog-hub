'use client';

import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Plus,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { cancelEstablishmentSubscription } from '~/actions/owner-billing.actions';
import { createHostedCheckoutForPaymentMethodChange } from '~/actions/checkout.actions';
import { CancelSubscriptionDialog } from '~/components/features/billing/CancelSubscriptionDialog';
import { SubscriptionCanceledBanner } from '~/components/features/billing/SubscriptionCanceledBanner';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import { formatMonthlyPrice } from '~/features/admin-billing/billing-formatters';
import {
  canShowCancelSubscriptionCta,
  canShowResubscribeCta,
  canShowSubscribeCta,
  countActiveSubscriptions,
  countAttentionSubscriptions,
  formatBillingDate,
  formatPaymentMethodLabel,
  resolveSubscriptionVisualVariant,
  toAnalyticsSubscriptionStatus,
} from '~/features/owner-billing/owner-billing.helpers';
import type {
  BillingDisplayStatus,
  OwnerSubscriptionCardData,
} from '~/features/owner-billing/owner-billing.types';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

type OwnerSubscriptionsViewProps = {
  cards: OwnerSubscriptionCardData[];
  cityName: string;
  stateCode: string;
};

const STATUS_LABELS: Record<BillingDisplayStatus, string> = {
  TRIAL: 'Trial',
  ACTIVE: 'Ativa',
  GRACE: 'Carência',
  SUSPENDED: 'Suspensa',
  AWAITING_PRICING: 'Sem preço',
  CANCELED: 'Cancelada',
};

const BADGE_CLASS =
  'shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold leading-none';

function buildStatusDetail(card: OwnerSubscriptionCardData): string | null {
  const { overview } = card;

  if (overview.status === 'TRIAL' && overview.trialDaysRemaining != null) {
    const daysLabel =
      overview.trialDaysRemaining === 1
        ? '1 dia restante'
        : `${overview.trialDaysRemaining} dias restantes`;
    return daysLabel;
  }

  if (overview.status === 'ACTIVE') {
    if (overview.paymentMethod.billingType === 'CREDIT_CARD') {
      return 'Renovação via cartão';
    }
    if (overview.paymentMethod.billingType === 'PIX') {
      return 'Renovação via Pix';
    }
    return 'Assinatura em dia';
  }

  if (overview.status === 'GRACE') {
    return 'Fatura vencida';
  }

  if (overview.status === 'SUSPENDED') {
    return 'Fora da vitrine pública';
  }

  if (overview.status === 'AWAITING_PRICING') {
    return 'Mensalidade indisponível';
  }

  if (overview.status === 'CANCELED') {
    return 'Cancelada';
  }

  return null;
}

function buildNextDateLabel(card: OwnerSubscriptionCardData): string {
  const { overview } = card;

  if (overview.status === 'TRIAL' && overview.paidUntil) {
    return `Expira em ${formatBillingDate(overview.paidUntil)}`;
  }

  if (overview.status === 'ACTIVE' && overview.nextDueDate) {
    return formatBillingDate(overview.nextDueDate) ?? '—';
  }

  if (overview.status === 'GRACE' && overview.graceEndsAt) {
    return `Suspensão em ${formatBillingDate(overview.graceEndsAt)}`;
  }

  if (overview.status === 'CANCELED' && overview.paidUntil) {
    return `Válida até ${formatBillingDate(overview.paidUntil)}`;
  }

  return '—';
}

function buildAttentionMessage(
  status: BillingDisplayStatus,
): string | null {
  if (status === 'TRIAL') {
    return 'Assine agora para evitar interrupções na vitrine.';
  }

  if (status === 'AWAITING_PRICING') {
    return 'A franquia ainda não definiu o valor da mensalidade.';
  }

  if (status === 'GRACE') {
    return 'Regularize o pagamento para manter a vitrine publicada.';
  }

  if (status === 'SUSPENDED') {
    return 'Regularize o pagamento para voltar à vitrine pública.';
  }

  return null;
}

function rowBackgroundClass(
  variant: ReturnType<typeof resolveSubscriptionVisualVariant>,
) {
  if (variant === 'trial') {
    return 'bg-[var(--color-warning-surface)]/25 hover:bg-[var(--color-warning-surface)]/35';
  }

  if (variant === 'attention') {
    return 'bg-[var(--color-error-surface)]/20 hover:bg-[var(--color-error-surface)]/30';
  }

  return 'hover:bg-muted/30';
}

function SubscriptionStatusBadge({ status }: { status: BillingDisplayStatus }) {
  if (status === 'ACTIVE') {
    return (
      <Badge variant="success" className={BADGE_CLASS}>
        {STATUS_LABELS[status]}
      </Badge>
    );
  }

  if (status === 'TRIAL') {
    return (
      <Badge
        className={cn(
          BADGE_CLASS,
          'border-transparent bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]',
        )}
      >
        {STATUS_LABELS[status]}
      </Badge>
    );
  }

  if (status === 'GRACE' || status === 'SUSPENDED') {
    return (
      <Badge variant="destructive" className={BADGE_CLASS}>
        {STATUS_LABELS[status]}
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className={BADGE_CLASS}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

function VitrineIndicator({ isEligible }: { isEligible: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold',
        isEligible
          ? 'text-[var(--color-success-default)]'
          : 'text-[var(--color-warning-foreground)]',
      )}
    >
      <span
        className={cn(
          'h-2 w-2 shrink-0 rounded-full',
          isEligible
            ? 'bg-[var(--color-success-default)]'
            : 'bg-[var(--color-warning-default)]',
        )}
        aria-hidden="true"
      />
      {isEligible ? 'Publicado' : 'Oculto'}
    </span>
  );
}

function SubscriptionTableRow({ card }: { card: OwnerSubscriptionCardData }) {
  const router = useRouter();
  const { overview } = card;
  const variant = resolveSubscriptionVisualVariant(overview.status);
  const showSubscribeCta = canShowSubscribeCta(overview);
  const showResubscribeCta = canShowResubscribeCta(overview);
  const showCancelCta = canShowCancelSubscriptionCta(overview);
  const showChangePaymentMethodCta =
    overview.baseSubscriptionId !== null &&
    (overview.status === 'ACTIVE' ||
      overview.status === 'GRACE' ||
      overview.status === 'SUSPENDED');
  const paymentLabel = formatPaymentMethodLabel(overview);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isCancelPending, startCancelTransition] = useTransition();
  const modulesTotal = overview.activeModules.reduce(
    (sum, module) => sum + module.contractedPrice,
    0,
  );
  const attentionMessage = buildAttentionMessage(overview.status);
  const statusDetail = buildStatusDetail(card);

  function handleSubscribeClick() {
    track('owner_subscription_start_click', {
      subscription_status: toAnalyticsSubscriptionStatus(overview.status),
    });
  }

  function handleChangePaymentMethodClick() {
    const subscriptionId = overview.baseSubscriptionId;
    if (!subscriptionId) {
      return;
    }

    setSubmitError(null);

    startTransition(async () => {
      const result = await createHostedCheckoutForPaymentMethodChange({
        subscriptionId,
      });

      if (!result.ok) {
        setSubmitError(result.error.message);
        return;
      }

      window.location.assign(result.data.checkoutUrl);
    });
  }

  function handleCancelClick() {
    setCancelError(null);
    track('owner_subscription_cancel_start', {
      subscription_status: toAnalyticsSubscriptionStatus(overview.status),
    });
    setCancelDialogOpen(true);
  }

  function handleCancelConfirm(input: { reason?: string; notes?: string }) {
    const subscriptionId = overview.baseSubscriptionId;
    if (!subscriptionId) {
      return;
    }

    setCancelError(null);

    startCancelTransition(async () => {
      const result = await cancelEstablishmentSubscription({
        subscriptionId,
        reason: input.reason,
        notes: input.notes,
      });

      if (!result.ok) {
        setCancelError(result.error.message);
        track('owner_subscription_cancel_error', {
          subscription_status: toAnalyticsSubscriptionStatus(overview.status),
        });
        return;
      }

      track('owner_subscription_cancel_confirm', {
        subscription_status: toAnalyticsSubscriptionStatus(overview.status),
        has_reason: Boolean(input.reason || input.notes),
      });

      setCancelDialogOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <CancelSubscriptionDialog
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        establishmentName={card.establishmentName}
        paidUntil={overview.nextDueDate ?? overview.paidUntil}
        activeModules={overview.activeModules}
        isPending={isCancelPending}
        errorMessage={cancelError}
        onConfirm={handleCancelConfirm}
      />
      <TableRow
        className={cn('transition-colors', rowBackgroundClass(variant))}
        data-testid={`subscription-card-${overview.status.toLowerCase()}`}
      >
        <TableCell className="px-5 py-4 align-top">
          <div className="flex min-w-[220px] items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <div className="space-y-1">
                <span className="block font-semibold text-foreground">
                  {card.establishmentName}
                </span>
                {!card.isComplete ? (
                  <span className="text-xs font-medium text-accent-foreground">
                    Cadastro incompleto
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                {[card.addressSummary, card.categoryLabel]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
              {attentionMessage ? (
                <p className="flex items-start gap-1.5 text-xs text-[var(--color-warning-foreground)]">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  {attentionMessage}
                </p>
              ) : null}
            </div>
          </div>
        </TableCell>

        <TableCell className="whitespace-nowrap px-5 py-4 align-top">
          <div className="space-y-1">
            <SubscriptionStatusBadge status={overview.status} />
            {statusDetail ? (
              <p className="whitespace-nowrap text-xs text-muted-foreground">
                {statusDetail}
              </p>
            ) : null}
          </div>
        </TableCell>

        <TableCell className="whitespace-nowrap px-5 py-4 align-top">
          <VitrineIndicator isEligible={overview.isVitrineEligible} />
        </TableCell>

        <TableCell className="px-5 py-4 align-top">
          <span className="text-sm font-medium text-foreground">
            {buildNextDateLabel(card)}
          </span>
        </TableCell>

        <TableCell className="px-5 py-4 align-top">
          {overview.activeModules.length > 0 ? (
            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-foreground">
                {formatMonthlyPrice(modulesTotal)}
              </span>
              <ul className="space-y-0.5">
                {overview.activeModules.map((module) => (
                  <li
                    key={module.subscriptionId}
                    className="text-xs text-muted-foreground"
                  >
                    {module.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </TableCell>

        <TableCell className="px-5 py-4 align-top">
          {paymentLabel ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{paymentLabel}</span>
            </div>
          ) : (
            <span className="text-sm text-muted-foreground">Não cadastrado</span>
          )}
        </TableCell>

        <TableCell className="px-5 py-4 align-top text-right">
          <div className="flex flex-col items-end gap-2">
            {showCancelCta ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-[44px] rounded-lg px-4 text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={isCancelPending}
                aria-haspopup="dialog"
                onClick={handleCancelClick}
              >
                Cancelar assinatura
              </Button>
            ) : null}
            {showChangePaymentMethodCta ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[40px] rounded-lg px-4 text-xs font-bold"
                disabled={isPending}
                onClick={handleChangePaymentMethodClick}
              >
                {isPending ? 'Abrindo…' : 'Trocar pagamento'}
              </Button>
            ) : null}
            {showSubscribeCta ? (
              <Button
                asChild
                size="sm"
                className="min-h-[40px] rounded-lg px-4 text-xs font-bold shadow-sm"
              >
                <Link
                  href={`/assinaturas/contratar?establishmentId=${card.establishmentId}`}
                  onClick={handleSubscribeClick}
                >
                  Assinar
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
            {showResubscribeCta ? (
              <Button
                asChild
                size="sm"
                className="min-h-[44px] rounded-lg px-4 text-xs font-bold shadow-sm"
              >
                <Link
                  href={`/assinaturas/contratar?establishmentId=${card.establishmentId}`}
                >
                  Assinar novamente
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
            {!showChangePaymentMethodCta &&
            !showSubscribeCta &&
            !showCancelCta &&
            !showResubscribeCta ? (
              <span className="text-xs text-muted-foreground">—</span>
            ) : null}
          </div>
        </TableCell>
      </TableRow>

      {submitError ? (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={7} className="px-5 py-0 pb-4">
            <Alert variant="destructive" role="alert">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  );
}

function SubscriptionsTable({ cards }: { cards: OwnerSubscriptionCardData[] }) {
  return (
    <div
      className="card-elevated overflow-hidden rounded-2xl border border-border/80 bg-card"
      data-component="DataTable"
    >
      <div className="overflow-x-auto">
        <Table className="min-w-[1080px]">
          <TableCaption className="sr-only">
            Assinaturas dos estabelecimentos nesta cidade
          </TableCaption>
          <TableHeader>
            <TableRow className="border-border bg-muted/40 hover:bg-muted/40">
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Estabelecimento
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Vitrine
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Próxima data
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Módulos / Valor
              </TableHead>
              <TableHead className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Pagamento
              </TableHead>
              <TableHead className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ações
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cards.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={7} className="p-0">
                  <div className="flex flex-col items-center px-6 py-20 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Building2 className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <p className="mt-5 text-lg font-semibold text-foreground">
                      Nenhum estabelecimento cadastrado
                    </p>
                    <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                      Você ainda não possui estabelecimentos nesta cidade.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              cards.map((card) => (
                <SubscriptionTableRow
                  key={card.establishmentId}
                  card={card}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export function OwnerSubscriptionsView({
  cards,
  cityName,
  stateCode,
}: OwnerSubscriptionsViewProps) {
  const totalEstablishments = cards.length;
  const activeCount = countActiveSubscriptions(cards);
  const attentionCount = countAttentionSubscriptions(cards);

  return (
    <div
      className="dashboard-enter space-y-8"
      data-testid="owner-subscriptions-view"
    >
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <CityContextChip cityName={cityName} stateCode={stateCode} />
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Minhas Assinaturas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            asChild
            variant="secondary"
            className="min-h-[44px] rounded-lg text-xs"
          >
            <Link href="/faturas">
              <FileText className="h-4 w-4" aria-hidden="true" />
              Minhas Faturas
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="min-h-[44px] rounded-lg border-[var(--color-primary-muted)] bg-[var(--color-primary-muted)]/40 text-xs text-primary hover:bg-[var(--color-primary-muted)]"
          >
            <Link href="/assinaturas/catalogo">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Contratar Módulos
            </Link>
          </Button>
        </div>
      </header>

      <section
        aria-label="Resumo das assinaturas"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <Card className="flex items-center justify-between rounded-xl p-4">
          <div>
            <span className="block text-xs font-medium text-muted-foreground">
              Total de Estabelecimentos
            </span>
            <span className="text-2xl font-extrabold text-foreground">
              {totalEstablishments}{' '}
              {totalEstablishments === 1 ? 'unidade' : 'unidades'}
            </span>
          </div>
        </Card>

        <Card className="flex items-center justify-between rounded-xl p-4">
          <div>
            <span className="block text-xs font-medium text-muted-foreground">
              Assinaturas Ativas
            </span>
            <span className="text-2xl font-extrabold text-[var(--color-success-default)]">
              {activeCount} {activeCount === 1 ? 'ativa' : 'ativas'}
            </span>
          </div>
          <CheckCircle2
            className="h-6 w-6 text-[var(--color-success-default)]"
            aria-hidden="true"
          />
        </Card>

        <Card className="flex items-center justify-between rounded-xl p-4">
          <div>
            <span className="block text-xs font-medium text-muted-foreground">
              Atenção Necessária
            </span>
            <span className="text-2xl font-extrabold text-[var(--color-warning-default)]">
              {attentionCount}
            </span>
          </div>
          <AlertTriangle
            className="h-6 w-6 text-[var(--color-warning-default)]"
            aria-hidden="true"
          />
        </Card>
      </section>

      <section aria-labelledby="owner-subscriptions-heading">
        <h2
          id="owner-subscriptions-heading"
          className="mb-4 text-lg font-bold text-foreground"
        >
          Gerenciar Assinaturas por Estabelecimento
        </h2>

        {cards.some((card) => card.overview.status === 'CANCELED') ? (
          <div className="mb-6 space-y-3">
            {cards
              .filter((card) => card.overview.status === 'CANCELED')
              .map((card) => (
                <SubscriptionCanceledBanner
                  key={card.establishmentId}
                  paidUntil={card.overview.paidUntil}
                  subscribeHref={`/assinaturas/contratar?establishmentId=${card.establishmentId}`}
                />
              ))}
          </div>
        ) : null}

        <SubscriptionsTable cards={cards} />
      </section>
    </div>
  );
}
