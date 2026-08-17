'use client';

import { ArrowLeft, ExternalLink, Lock, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';

import { createHostedCheckout } from '~/actions/checkout.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { InvoiceSummaryCard } from '~/components/ui/InvoiceSummaryCard';
import { Label } from '~/components/ui/label';
import { formatBrl } from '~/features/admin-billing/billing-formatters';
import {
  persistCheckoutAnalyticsContext,
} from '~/features/owner-billing/checkout-analytics.helpers';
import type { CheckoutPageData } from '~/features/owner-billing/checkout.types';
import { track } from '~/lib/analytics/track';

type OwnerCheckoutViewProps = {
  data: CheckoutPageData;
};

export function OwnerCheckoutView({ data }: OwnerCheckoutViewProps) {
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const monthlyPrice = data.quote.monthlyPrice;

  function handleRedirectToPayment() {
    if (!acceptTerms) {
      return;
    }

    setSubmitError(null);

    startTransition(async () => {
      const result = await createHostedCheckout({
        establishmentId: data.establishment.id,
      });

      if (!result.ok) {
        setSubmitError(result.error.message);
        return;
      }

      persistCheckoutAnalyticsContext(result.data.sessionId, {
        item_type: 'base',
        value: monthlyPrice,
      });
      track('owner_checkout_redirected', {
        item_type: 'base',
        value: monthlyPrice,
      });

      window.location.assign(result.data.checkoutUrl);
    });
  }

  return (
    <div className="dashboard-enter space-y-8" data-testid="owner-checkout-view">
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <Button
            asChild
            variant="secondary"
            size="icon"
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-lg"
          >
            <Link href="/assinaturas" aria-label="Voltar para assinaturas">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          </Button>
          <div>
            <span className="block text-xs font-semibold text-primary">
              Pagamento seguro via Asaas
            </span>
            <h1 className="text-xl font-bold text-foreground">
              Assinatura — {data.establishment.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[var(--color-success-default)]/30 bg-[var(--color-success-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-success-foreground)]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Conexão criptografada (256-bit SSL)
        </div>
      </header>

      {submitError ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="space-y-5 rounded-2xl p-6 shadow-sm">
            <div className="border-b border-border pb-4">
              <h2 className="text-base font-extrabold text-foreground">
                Confirme antes de pagar
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Revise o plano abaixo. Ao continuar, você será redirecionado para
                a página segura do Asaas, onde poderá escolher cartão de crédito
                ou Pix e informar os dados do pagador.
              </p>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-[var(--color-primary-muted)] bg-[var(--color-primary-muted)]/30 p-3 text-[11px] text-primary">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Não coletamos dados de cartão nem chaves Pix neste site. Todo o
                pagamento acontece na infraestrutura certificada do{' '}
                <strong>Asaas</strong>.
              </p>
            </div>

            <div className="flex items-start gap-2">
              <input
                id="acceptTerms"
                type="checkbox"
                checked={acceptTerms}
                onChange={(event) => setAcceptTerms(event.target.checked)}
                className="mt-1 min-h-[16px] min-w-[16px] rounded border-border text-primary focus-visible:ring-2 focus-visible:ring-ring"
              />
              <Label
                htmlFor="acceptTerms"
                className="text-xs leading-tight text-muted-foreground"
              >
                Autorizo a cobrança recorrente de {formatBrl(monthlyPrice)}/mês.
                Posso cancelar ou alterar a forma de pagamento a qualquer momento
                no meu painel.
              </Label>
            </div>

            <Button
              type="button"
              disabled={!acceptTerms || isPending}
              onClick={handleRedirectToPayment}
              className="min-h-[44px] w-full rounded-xl text-sm font-bold shadow-lg"
              data-testid="hosted-checkout-cta"
            >
              Ir para o pagamento
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Card>
        </div>

        <aside className="lg:col-span-5">
          <InvoiceSummaryCard
            quote={data.quote}
            cityName={data.cityName}
            stateCode={data.stateCode}
            establishmentName={data.establishment.name}
          />
        </aside>
      </div>
    </div>
  );
}
