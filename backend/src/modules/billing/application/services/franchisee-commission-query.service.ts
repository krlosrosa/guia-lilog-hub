import { Injectable } from '@nestjs/common';

import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type { AsaasPaymentListItem } from '~/modules/billing/application/gateways/providers/asaas.types';
import {
  commissionEventDateToIso,
  isDateInInclusiveRange,
  mergePaymentsById,
  resolveCommissionEventDate,
} from '~/modules/billing/application/helpers/commission-payment-date.helpers';
import { mapAsaasPaymentStatusToCommissionStatus } from '~/modules/billing/application/helpers/map-asaas-commission-status';
import { FranchiseeCommissionSourceRepository } from '~/modules/billing/domain/franchisee-commission-source.port';
import type { FranchiseeCommissionListItemDto } from '~/modules/billing/domain/franchisee-commission.types';
import { extractFranchiseeSplitFromPayment } from '~/modules/billing/domain/services/commission-split.service';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

const CACHE_TTL_MS = 60_000;
const SETTLED_PAYMENT_STATUSES = new Set(['RECEIVED', 'CONFIRMED']);

export interface FranchiseeCommissionQueryInput {
  franchiseeId: string;
  cityIds: string[];
  walletId: string | null;
  dateFrom?: string;
  dateTo?: string;
  establishmentId?: string;
  billingType?: BillingType;
}

interface CacheEntry {
  expiresAt: number;
  items: FranchiseeCommissionListItemDto[];
}

function isCityFilterDisabled(): boolean {
  return process.env.FRANCHISEE_COMMISSIONS_SKIP_CITY_FILTER === 'true';
}

function toDateOnlyString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function resolvePaymentDateRange(
  dateFrom?: string,
  dateTo?: string,
): { paymentDateGe: string; paymentDateLe: string } {
  const today = new Date();
  const paymentDateLe = dateTo ?? toDateOnlyString(today);

  if (dateFrom) {
    return { paymentDateGe: dateFrom, paymentDateLe };
  }

  const twelveMonthsAgo = new Date(today);
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

  return {
    paymentDateGe: toDateOnlyString(twelveMonthsAgo),
    paymentDateLe,
  };
}

function buildCacheKey(input: FranchiseeCommissionQueryInput): string {
  return JSON.stringify({
    franchiseeId: input.franchiseeId,
    cityIds: [...input.cityIds].sort(),
    walletId: input.walletId,
    dateFrom: input.dateFrom ?? '',
    dateTo: input.dateTo ?? '',
    establishmentId: input.establishmentId ?? '',
    billingType: input.billingType ?? '',
    skipCityFilter: isCityFilterDisabled(),
  });
}

function isSettledCommissionCandidate(
  payment: AsaasPaymentListItem,
  walletId: string,
  paymentDateGe: string,
  paymentDateLe: string,
): boolean {
  if (!SETTLED_PAYMENT_STATUSES.has(payment.status)) {
    return false;
  }

  const eventDate = resolveCommissionEventDate(payment);

  if (
    !eventDate ||
    !isDateInInclusiveRange(eventDate, paymentDateGe, paymentDateLe)
  ) {
    return false;
  }

  return extractFranchiseeSplitFromPayment(payment.split, walletId) !== null;
}

@Injectable()
export class FranchiseeCommissionQueryService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly asaasProvider: AsaasProvider,
    private readonly commissionSourceRepository: FranchiseeCommissionSourceRepository,
  ) {}

  async list(
    input: FranchiseeCommissionQueryInput,
  ): Promise<FranchiseeCommissionListItemDto[]> {
    if (!input.walletId) {
      return [];
    }

    const cacheKey = buildCacheKey(input);
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.items;
    }

    const items = await this.fetchAndMap(input);

    this.cache.set(cacheKey, {
      items,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return items;
  }

  clearCache(): void {
    this.cache.clear();
  }

  private async fetchPaymentsFromAsaas(
    paymentDateGe: string,
    paymentDateLe: string,
    billingType?: BillingType,
  ): Promise<AsaasPaymentListItem[]> {
    const baseQuery = {
      paymentDateGe,
      paymentDateLe,
      billingType,
    };

    const [byPaymentDate, confirmedByDateCreated] = await Promise.all([
      this.asaasProvider.listPayments({
        ...baseQuery,
        dateFilter: 'paymentDate',
      }),
      this.asaasProvider.listPayments({
        ...baseQuery,
        status: 'CONFIRMED',
        dateFilter: 'dateCreated',
      }),
    ]);

    return mergePaymentsById(byPaymentDate, confirmedByDateCreated);
  }

  private async fetchAndMap(
    input: FranchiseeCommissionQueryInput,
  ): Promise<FranchiseeCommissionListItemDto[]> {
    const { paymentDateGe, paymentDateLe } = resolvePaymentDateRange(
      input.dateFrom,
      input.dateTo,
    );

    const payments = await this.fetchPaymentsFromAsaas(
      paymentDateGe,
      paymentDateLe,
      input.billingType,
    );

    const settledPayments = payments.filter((payment) =>
      isSettledCommissionCandidate(
        payment,
        input.walletId!,
        paymentDateGe,
        paymentDateLe,
      ),
    );

    if (settledPayments.length === 0) {
      return [];
    }

    const subscriptionIdsByPaymentId = new Map<string, string | null>(
      settledPayments.map((payment) => [payment.id, payment.subscriptionId]),
    );
    const checkoutSessionIdsByPaymentId = new Map<string, string | null>(
      settledPayments.map((payment) => [
        payment.id,
        payment.checkoutSessionId,
      ]),
    );

    const attributionByPaymentId =
      await this.commissionSourceRepository.resolveAttribution(
        settledPayments.map((payment) => payment.id),
        {
          asaasSubscriptionIdsByPaymentId: subscriptionIdsByPaymentId,
          asaasCheckoutSessionIdsByPaymentId: checkoutSessionIdsByPaymentId,
        },
      );

    const skipCityFilter = isCityFilterDisabled();
    const items: FranchiseeCommissionListItemDto[] = [];

    for (const payment of settledPayments) {
      const splitValues = extractFranchiseeSplitFromPayment(
        payment.split,
        input.walletId!,
      );

      if (!splitValues) {
        continue;
      }

      const attribution = attributionByPaymentId.get(payment.id);

      if (!attribution) {
        continue;
      }

      if (
        !skipCityFilter &&
        input.cityIds.length > 0 &&
        !input.cityIds.includes(attribution.cityId)
      ) {
        continue;
      }

      if (
        input.establishmentId &&
        attribution.establishmentId !== input.establishmentId
      ) {
        continue;
      }

      const eventDate = resolveCommissionEventDate(payment);

      if (!eventDate) {
        continue;
      }

      items.push({
        id: payment.id,
        date: commissionEventDateToIso(eventDate),
        establishmentId: attribution.establishmentId,
        establishmentName: attribution.establishmentName,
        billingType: payment.billingType,
        transactionAmount: payment.value,
        rate: splitValues.percentualValue,
        commissionAmount: splitValues.totalValue,
        status: mapAsaasPaymentStatusToCommissionStatus(payment.status),
      });
    }

    items.sort(
      (left, right) =>
        new Date(right.date).getTime() - new Date(left.date).getTime(),
    );

    return items;
  }
}
