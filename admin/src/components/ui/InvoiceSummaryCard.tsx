'use client';

import { CheckCircle2 } from 'lucide-react';

import { Card } from '~/components/ui/card';
import {
  formatBrl,
  formatMonthlyPrice,
} from '~/features/admin-billing/billing-formatters';
import { formatSplitCommissionLabel } from '~/features/owner-billing/checkout.helpers';
import type { CheckoutQuoteDto } from '~/features/owner-billing/checkout.types';
import { formatBillingDate } from '~/features/owner-billing/owner-billing.helpers';
import {
  formatAddonBillingTypeLabel,
} from '~/features/owner-billing/addons-catalog.helpers';

type InvoiceSummaryCardProps = {
  quote: CheckoutQuoteDto;
  cityName: string;
  stateCode: string;
  establishmentName: string;
  variant?: 'base' | 'addon';
  addonItemName?: string;
  addonItemType?: 'module' | 'service';
  billingType?: 'CREDIT_CARD' | 'PIX';
};

export function InvoiceSummaryCard({
  quote,
  cityName,
  stateCode,
  establishmentName,
  variant = 'base',
  addonItemName,
  addonItemType = 'module',
  billingType = 'PIX',
}: InvoiceSummaryCardProps) {
  const cityLabel = `${cityName}/${stateCode}`;
  const nextCycleLabel = formatBillingDate(quote.nextCycleDate);
  const isAddon = variant === 'addon';

  return (
    <Card className="space-y-6 rounded-2xl p-6 shadow-sm">
      <h2 className="border-b border-border pb-3 text-base font-extrabold text-foreground">
        Resumo da Contratação
      </h2>

      <dl className="space-y-3 text-xs">
        {isAddon && addonItemName ? (
          <>
            <div className="flex items-center justify-between gap-3 text-muted-foreground">
              <dt>{addonItemType === 'module' ? 'Módulo' : 'Serviço'}</dt>
              <dd className="font-semibold text-foreground">{addonItemName}</dd>
            </div>

            <div className="flex items-center justify-between gap-3 text-muted-foreground">
              <dt>
                {addonItemType === 'module' ? 'Preço mensal' : 'Pagamento único'}
              </dt>
              <dd className="font-semibold text-foreground">
                {addonItemType === 'module'
                  ? formatMonthlyPrice(quote.monthlyPrice)
                  : formatBrl(quote.monthlyPrice)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 text-muted-foreground">
              <dt>Forma de cobrança</dt>
              <dd className="font-semibold text-foreground">
                {formatAddonBillingTypeLabel(billingType)}
              </dd>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 text-muted-foreground">
              <dt>Mensalidade Base ({cityLabel})</dt>
              <dd className="font-semibold text-foreground">
                {formatMonthlyPrice(quote.monthlyPrice)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 text-muted-foreground">
              <dt>Período Inicial Gratuidade (Trial 15d)</dt>
              <dd className="font-semibold text-[var(--color-success-default)]">
                - {formatBrl(0)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 text-muted-foreground">
              <dt>Taxa de Adesão / Ativação</dt>
              <dd className="font-semibold text-foreground">Grátis</dd>
            </div>
          </>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <dt className="font-extrabold text-foreground">
            {isAddon ? 'Total da contratação' : 'Total Devido Hoje'}
          </dt>
          <dd className="text-2xl font-black text-primary">
            {isAddon && addonItemType === 'module'
              ? formatMonthlyPrice(quote.monthlyPrice)
              : formatBrl(quote.monthlyPrice)}
          </dd>
        </div>
      </dl>

      {isAddon && nextCycleLabel && addonItemType === 'module' ? (
        <p className="text-right text-[11px] text-muted-foreground">
          Próximo ciclo em {nextCycleLabel}
        </p>
      ) : null}

      {!isAddon && nextCycleLabel ? (
        <p className="text-right text-[11px] text-muted-foreground">
          Próximo ciclo em {nextCycleLabel}
        </p>
      ) : null}

      {!isAddon && quote.split ? (
        <section
          aria-label="Transparência do split com a franquia local"
          className="space-y-2 rounded-xl border border-border bg-muted/50 p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--color-primary-muted)] px-2 py-1 text-xs font-bold text-primary">
              Split Automático
            </span>
            <h3 className="text-xs font-bold text-foreground">
              Desenvolvimento Local de {quote.split.cityLabel}
            </h3>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Esta cidade possui a franquia oficial{' '}
            <strong className="text-foreground">{quote.split.franchiseeName}</strong>.
            Ao confirmar,{' '}
            <strong className="text-foreground">
              {formatSplitCommissionLabel(quote.split)}
            </strong>{' '}
            são repassados automaticamente à carteira local do franqueado via
            gateway Asaas.
          </p>
        </section>
      ) : null}

      {!isAddon ? (
      <ul className="space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <li className="flex items-center gap-2">
          <CheckCircle2
            className="h-4 w-4 text-[var(--color-success-default)]"
            aria-hidden="true"
          />
          Cancelamento fácil a qualquer momento
        </li>
        <li className="flex items-center gap-2">
          <CheckCircle2
            className="h-4 w-4 text-[var(--color-success-default)]"
            aria-hidden="true"
          />
          Ativação e publicação imediata na vitrine de{' '}
          <span className="font-medium text-foreground">{establishmentName}</span>
        </li>
      </ul>
      ) : null}
    </Card>
  );
}
