import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import type { Subscription } from '~/modules/billing/domain/subscription.entity';
import {
  EstablishmentsFacade,
  type EstablishmentBillingContextDto,
} from '~/modules/establishments/application/facades/establishments.facade';

export interface EstablishmentBillingSnapshot {
  establishmentId: string;
  context: EstablishmentBillingContextDto;
  baseSubscription: Subscription | null;
  cityHasPrice: boolean;
}

export interface LoadedEstablishmentBillingContexts {
  snapshots: Map<string, EstablishmentBillingSnapshot>;
  trialDays: number;
  referenceDate: Date;
}

@Injectable()
export class EstablishmentBillingContextLoader {
  constructor(
    private readonly configService: ConfigService,
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly cityPriceRepository: CityPriceRepository,
  ) {}

  async load(
    establishmentIds: string[],
  ): Promise<LoadedEstablishmentBillingContexts> {
    const referenceDate = new Date();
    const trialDays = this.configService.get<number>('BILLING_TRIAL_DAYS', 15);
    const uniqueIds = [...new Set(establishmentIds)];

    if (uniqueIds.length === 0) {
      return {
        snapshots: new Map(),
        trialDays,
        referenceDate,
      };
    }

    const [contexts, baseSubscriptions] = await Promise.all([
      this.establishmentsFacade.findBillingContextsByIds(uniqueIds),
      this.subscriptionRepository.findBaseByEstablishmentIds(uniqueIds),
    ]);

    const cityIds = [
      ...new Set([...contexts.values()].map((context) => context.cityId)),
    ];
    const cityPrices = await this.cityPriceRepository.findByCityIds(cityIds);
    const snapshots = new Map<string, EstablishmentBillingSnapshot>();

    for (const establishmentId of uniqueIds) {
      const context = contexts.get(establishmentId);

      if (!context) {
        continue;
      }

      snapshots.set(establishmentId, {
        establishmentId,
        context,
        baseSubscription: baseSubscriptions.get(establishmentId) ?? null,
        cityHasPrice: cityPrices.has(context.cityId),
      });
    }

    return {
      snapshots,
      trialDays,
      referenceDate,
    };
  }
}
