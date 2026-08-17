import { Injectable, Logger } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import type { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';

export interface ExpireCheckoutSessionsInput {
  referenceDate?: Date;
}

export interface ExpireCheckoutSessionsOutput {
  expiredCount: number;
}

/**
 * Sweeps checkout sessions whose deadline passed without a terminal webhook.
 * Idempotent: already-terminal rows are never returned by the query. Calls
 * `cancelCheckout` on Asaas when the session still has an id there, then
 * marks the local row `EXPIRED` so the partial unique index releases the slot.
 */
@Injectable()
export class ExpireCheckoutSessionsUseCase extends AbstractUseCase<
  ExpireCheckoutSessionsInput,
  ExpireCheckoutSessionsOutput
> {
  private readonly logger = new Logger(ExpireCheckoutSessionsUseCase.name);

  constructor(
    private readonly checkoutSessionRepository: CheckoutSessionRepository,
    private readonly asaasProvider: AsaasProvider,
  ) {
    super();
  }

  async execute(
    input: ExpireCheckoutSessionsInput = {},
  ): Promise<ExpireCheckoutSessionsOutput> {
    const referenceDate = input.referenceDate ?? new Date();
    const sessions =
      await this.checkoutSessionRepository.findByStatusAndExpiredBefore({
        status: 'PENDING',
        expiresBefore: referenceDate,
      });

    let expiredCount = 0;

    for (const session of sessions) {
      if (session.isTerminal()) {
        continue;
      }

      await this.cancelRemoteCheckoutWhenPresent(session);
      const transition = session.expire();

      if (!transition.ok) {
        continue;
      }

      await this.checkoutSessionRepository.save(session);
      expiredCount += 1;
    }

    this.logger.log(
      JSON.stringify({
        job: 'expire-checkout-sessions',
        referenceDate: referenceDate.toISOString(),
        candidates: sessions.length,
        expiredCount,
      }),
    );

    return { expiredCount };
  }

  private async cancelRemoteCheckoutWhenPresent(
    session: CheckoutSession,
  ): Promise<void> {
    const asaasCheckoutId = session.asaasCheckoutId;

    if (!asaasCheckoutId) {
      return;
    }

    try {
      await this.asaasProvider.cancelCheckout(asaasCheckoutId);
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: 'checkout_remote_cancel_failed_on_expire',
          checkoutSessionId: session.id,
          asaasCheckoutId,
          error: error instanceof Error ? error.message : 'Unknown error',
        }),
      );
    }
  }
}
