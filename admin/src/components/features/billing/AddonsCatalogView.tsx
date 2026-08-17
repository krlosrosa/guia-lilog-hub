'use client';

import { ArrowLeft, ExternalLink, Lock, Package, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';

import { createAddonHostedCheckout } from '~/actions/owner-billing.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { InvoiceSummaryCard } from '~/components/ui/InvoiceSummaryCard';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import {
  formatCatalogPrice,
  formatMonthlyPrice,
} from '~/features/admin-billing/billing-formatters';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import {
  addonStateLabel,
  buildAddonPreContractPreview,
  mapCatalogItemsForEstablishment,
} from '~/features/owner-billing/addons-catalog.helpers';
import { persistCheckoutAnalyticsContext } from '~/features/owner-billing/checkout-analytics.helpers';
import type {
  AddonCatalogItemViewModel,
  AddonsCatalogPageData,
} from '~/features/owner-billing/addons-catalog.types';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

type AddonsCatalogViewProps = AddonsCatalogPageData & {
  cityName: string;
  stateCode: string;
};

type PendingConfirmation = {
  item: AddonCatalogItemViewModel;
};

export function AddonsCatalogView({
  establishments,
  catalogItems,
  initialEstablishmentId,
  cityName,
  stateCode,
}: AddonsCatalogViewProps) {
  const [selectedEstablishmentId, setSelectedEstablishmentId] = useState(
    initialEstablishmentId ?? establishments[0]?.establishment.id ?? '',
  );
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedEstablishment = establishments.find(
    (option) => option.establishment.id === selectedEstablishmentId,
  );

  const mappedItems = useMemo(() => {
    if (!selectedEstablishment) {
      return [];
    }

    return mapCatalogItemsForEstablishment(
      catalogItems,
      selectedEstablishment.overview,
    );
  }, [catalogItems, selectedEstablishment]);

  const moduleItems = mappedItems.filter((item) => item.type === 'MODULE');
  const serviceItems = mappedItems.filter((item) => item.type === 'SERVICE');

  function openConfirmation(item: AddonCatalogItemViewModel) {
    setSubmitError(null);
    setPendingConfirmation({ item });
  }

  function closeConfirmation() {
    if (isPending) {
      return;
    }

    setPendingConfirmation(null);
    setSubmitError(null);
  }

  function handleConfirmContract() {
    if (!pendingConfirmation || !selectedEstablishment) {
      return;
    }

    const { item } = pendingConfirmation;

    startTransition(async () => {
      const result = await createAddonHostedCheckout({
        establishmentId: selectedEstablishment.establishment.id,
        intent: item.type === 'MODULE' ? 'MODULE' : 'SERVICE',
        catalogItemId: item.id,
      });

      if (!result.ok) {
        setSubmitError(result.error.message);
        return;
      }

      const itemType = item.type === 'MODULE' ? 'module' : 'service';
      persistCheckoutAnalyticsContext(result.data.sessionId, {
        item_type: itemType,
        value: item.price,
      });
      track('owner_checkout_redirected', {
        item_type: itemType,
        value: item.price,
      });

      setPendingConfirmation(null);
      window.location.assign(result.data.checkoutUrl);
    });
  }

  const confirmationPreview =
    pendingConfirmation && selectedEstablishment
      ? buildAddonPreContractPreview(
          pendingConfirmation.item,
          selectedEstablishment.overview,
        )
      : null;

  return (
    <div
      className="dashboard-enter space-y-8"
      data-testid="addons-catalog-view"
    >
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="hidden min-h-[44px] min-w-[44px] rounded-lg sm:inline-flex"
          >
            <Link href="/assinaturas" aria-label="Voltar para assinaturas">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          </Button>
          <div className="space-y-2">
            <CityContextChip cityName={cityName} stateCode={stateCode} />
            <div>
              <h1 className="text-xl font-bold text-foreground sm:text-2xl">
                Catálogo de Módulos & Serviços Extras
              </h1>
              <p className="text-xs text-muted-foreground">
                Aumente sua visibilidade e atraia mais clientes em{' '}
                {cityName}/{stateCode}.
              </p>
            </div>
          </div>
        </div>

        {establishments.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3 sm:min-w-[280px]">
            <Label htmlFor="establishment-selector" className="text-xs font-semibold">
              Para:
            </Label>
            <Select
              value={selectedEstablishmentId}
              onValueChange={setSelectedEstablishmentId}
            >
              <SelectTrigger
                id="establishment-selector"
                className="min-h-[44px] bg-background text-xs font-semibold"
              >
                <SelectValue placeholder="Selecione o estabelecimento" />
              </SelectTrigger>
              <SelectContent>
                {establishments.map((option) => (
                  <SelectItem
                    key={option.establishment.id}
                    value={option.establishment.id}
                  >
                    {option.establishment.name} ({option.statusLabel})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </header>

      {establishments.length === 0 ? (
        <Card className="rounded-xl p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Você ainda não possui estabelecimentos nesta cidade.
          </p>
        </Card>
      ) : null}

      {catalogItems.length === 0 ? (
        <Alert role="status">
          <AlertDescription>
            Nenhum item ativo está disponível no catálogo no momento.
          </AlertDescription>
        </Alert>
      ) : null}

      <section aria-labelledby="modules-heading" className="space-y-4">
        <div>
          <h2
            id="modules-heading"
            className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-foreground"
          >
            Módulos Extras Mensais
            <Badge className="rounded-full bg-[var(--color-primary-muted)] px-2.5 py-0.5 text-[11px] text-primary">
              Recorrentes
            </Badge>
          </h2>
          <p className="text-xs text-muted-foreground">
            Valores somados à fatura mensal do seu estabelecimento. Cancele quando
            quiser.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {moduleItems.map((item) => (
            <CatalogItemCard
              key={item.id}
              item={item}
              onContract={() => openConfirmation(item)}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="services-heading" className="space-y-4">
        <div>
          <h2
            id="services-heading"
            className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-foreground"
          >
            Serviços Avulsos
            <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">
              Pagamento Único
            </Badge>
          </h2>
          <p className="text-xs text-muted-foreground">
            Contrate serviços pontuais sem cobrança mensal recorrente.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {serviceItems.map((item) => (
            <ServiceItemCard
              key={item.id}
              item={item}
              onPurchase={() => openConfirmation(item)}
            />
          ))}
        </div>
      </section>

      <Dialog
        open={pendingConfirmation != null}
        onOpenChange={(open) => {
          if (!open) {
            closeConfirmation();
          }
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Confirmar contratação</DialogTitle>
            <DialogDescription>
              Revise o resumo antes de continuar para o pagamento em{' '}
              <strong>{selectedEstablishment?.establishment.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {pendingConfirmation && confirmationPreview ? (
            <>
              <InvoiceSummaryCard
                variant="addon"
                addonItemName={pendingConfirmation.item.name}
                addonItemType={
                  pendingConfirmation.item.type === 'MODULE' ? 'module' : 'service'
                }
                billingType={confirmationPreview.billingType}
                quote={{
                  monthlyPrice: confirmationPreview.price,
                  nextCycleDate: confirmationPreview.nextCycleDate ?? '',
                  split: null,
                }}
                cityName={cityName}
                stateCode={stateCode}
                establishmentName={
                  selectedEstablishment?.establishment.name ?? 'Estabelecimento'
                }
              />

              <div className="flex items-start gap-3 rounded-xl border border-[var(--color-primary-muted)] bg-[var(--color-primary-muted)]/30 p-3 text-[11px] text-primary">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  Ao continuar, você será redirecionado para a página segura do{' '}
                  <strong>Asaas</strong>, onde escolhe a forma de pagamento e
                  conclui a contratação.
                </p>
              </div>
            </>
          ) : null}

          {submitError ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              disabled={isPending}
              onClick={closeConfirmation}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-[44px] gap-1.5"
              disabled={isPending}
              onClick={handleConfirmContract}
              data-testid="addon-hosted-checkout-cta"
            >
              {isPending ? 'Redirecionando…' : 'Ir para o pagamento'}
              {!isPending ? (
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              ) : null}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CatalogItemCard({
  item,
  onContract,
}: {
  item: AddonCatalogItemViewModel;
  onContract: () => void;
}) {
  const stateBadge = addonStateLabel(item.state);
  const isInteractive = item.state === 'available';

  return (
    <Card
      className={cn(
        'owner-catalog-card flex flex-col justify-between rounded-2xl p-6',
        item.state === 'contracted' && 'border-2 border-primary/40',
        item.state === 'blocked' && 'opacity-80',
      )}
      data-testid={`catalog-module-card-${item.id}`}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-warning-surface)] text-[var(--color-warning-default)]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          {stateBadge ? (
            <Badge
              variant={item.state === 'contracted' ? 'success' : 'secondary'}
              className="rounded-full"
            >
              {stateBadge}
            </Badge>
          ) : null}
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-extrabold text-foreground">{item.name}</h3>
          {item.description ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {item.description}
            </p>
          ) : null}
        </div>

        {item.blockReason ? (
          <p className="rounded-lg border border-[var(--color-warning-default)]/30 bg-[var(--color-warning-surface)] px-3 py-2 text-[11px] text-[var(--color-warning-foreground)]">
            {item.blockReason}
          </p>
        ) : null}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
        <div>
          <span className="block text-xs text-muted-foreground">Preço mensal</span>
          <span className="text-xl font-extrabold text-foreground">
            {formatMonthlyPrice(item.price)}
          </span>
        </div>

        <Button
          type="button"
          className="min-h-[44px] rounded-lg px-4 text-xs font-bold"
          disabled={!isInteractive}
          onClick={onContract}
        >
          {item.state === 'contracted' ? 'Contratado' : 'Contratar'}
        </Button>
      </div>
    </Card>
  );
}

function ServiceItemCard({
  item,
  onPurchase,
}: {
  item: AddonCatalogItemViewModel;
  onPurchase: () => void;
}) {
  const stateBadge = addonStateLabel(item.state);
  const isInteractive = item.state === 'available';

  return (
    <Card
      className={cn(
        'owner-catalog-card flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-start',
        item.state === 'pending_payment' && 'border-[var(--color-warning-default)]/40',
      )}
      data-testid={`catalog-service-card-${item.id}`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="rounded bg-[var(--color-warning-surface)] text-[10px] text-[var(--color-warning-foreground)]">
            Serviço avulso
          </Badge>
          {stateBadge ? (
            <Badge variant="secondary" className="rounded-full text-[10px]">
              {stateBadge}
            </Badge>
          ) : null}
        </div>

        <h3 className="text-base font-extrabold text-foreground">{item.name}</h3>
        {item.description ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        ) : null}

        <p className="pt-2 text-xs font-bold text-primary">
          Pagamento único: {formatCatalogPrice(item.price, 'SERVICE')} (sem mensalidade)
        </p>

        {item.blockReason ? (
          <p className="rounded-lg border border-[var(--color-warning-default)]/30 bg-[var(--color-warning-surface)] px-3 py-2 text-[11px] text-[var(--color-warning-foreground)]">
            {item.blockReason}
          </p>
        ) : null}
      </div>

      <Button
        type="button"
        variant={isInteractive ? 'default' : 'secondary'}
        className="min-h-[44px] shrink-0 rounded-xl px-4 text-xs font-bold"
        disabled={!isInteractive}
        onClick={onPurchase}
      >
        <Package className="mr-2 h-4 w-4" aria-hidden="true" />
        {item.state === 'pending_payment'
          ? 'Aguardando pagamento'
          : 'Comprar serviço'}
      </Button>
    </Card>
  );
}
