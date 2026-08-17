import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import type {
  AsaasSplitView,
  SplitInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';
import type { CommissionEffectiveValues } from '~/modules/billing/domain/commission.entity';
import { Money } from '~/modules/billing/domain/money.vo';
import type { ActiveFranchiseeByCityDto } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface NormalizedSplitEntry {
  walletId: string;
  percentualValue: number;
}

export function normalizeExpectedSplit(
  split: SplitInput[] | undefined,
): NormalizedSplitEntry[] {
  if (!split?.length) {
    return [];
  }

  return split.map((entry) => ({
    walletId: entry.walletId,
    percentualValue: entry.percentualValue,
  }));
}

export function normalizePaymentSplit(
  split: AsaasWebhookPaymentPayload['split'],
): NormalizedSplitEntry[] {
  if (!split?.length) {
    return [];
  }

  return split
    .filter(
      (entry): entry is { walletId: string; percentualValue: number } =>
        typeof entry.walletId === 'string' &&
        typeof entry.percentualValue === 'number',
    )
    .map((entry) => ({
      walletId: entry.walletId,
      percentualValue: entry.percentualValue,
    }));
}

export function paymentSplitsMatch(
  actual: AsaasWebhookPaymentPayload['split'],
  expected: SplitInput[] | undefined,
): boolean {
  const normalizedActual = normalizePaymentSplit(actual);
  const normalizedExpected = normalizeExpectedSplit(expected);

  if (normalizedActual.length !== normalizedExpected.length) {
    return false;
  }

  return normalizedExpected.every((expectedEntry, index) => {
    const actualEntry = normalizedActual[index];
    return (
      actualEntry?.walletId === expectedEntry.walletId &&
      actualEntry?.percentualValue === expectedEntry.percentualValue
    );
  });
}

export interface FranchiseeSplitValues {
  totalValue: number;
  percentualValue: number;
}

export function extractFranchiseeSplitFromPayment(
  split: AsaasSplitView[] | undefined,
  walletId: string,
): FranchiseeSplitValues | null {
  const franchiseeSplit = split?.find((entry) => entry.walletId === walletId);

  if (!franchiseeSplit) {
    return null;
  }

  const { totalValue, percentualValue } = franchiseeSplit;

  if (totalValue === undefined || percentualValue === undefined) {
    return null;
  }

  return { totalValue, percentualValue };
}

export function extractEffectiveCommission(input: {
  payment: AsaasWebhookPaymentPayload;
  franchisee: ActiveFranchiseeByCityDto | null;
  invoiceId: string;
  establishmentId: string;
  cityId: string;
}): CommissionEffectiveValues | null {
  if (!input.franchisee?.walletId) {
    return null;
  }

  const baseAmount = input.payment.value;

  if (baseAmount === undefined) {
    return null;
  }

  const splitEntries = input.payment.split ?? [];
  const franchiseeSplit = splitEntries.find(
    (entry) => entry.walletId === input.franchisee?.walletId,
  );

  if (franchiseeSplit) {
    const amount = franchiseeSplit.totalValue;
    const rate = franchiseeSplit.percentualValue;

    if (amount === undefined || rate === undefined) {
      return null;
    }

    return {
      invoiceId: input.invoiceId,
      franchiseeId: input.franchisee.franchiseeId,
      establishmentId: input.establishmentId,
      cityId: input.cityId,
      rate,
      baseAmount,
      amount,
    };
  }

  const rate = input.franchisee.commissionRate;
  const amount = Money.fromDecimalBrl((baseAmount * rate) / 100).toDecimalBrl();

  return {
    invoiceId: input.invoiceId,
    franchiseeId: input.franchisee.franchiseeId,
    establishmentId: input.establishmentId,
    cityId: input.cityId,
    rate,
    baseAmount,
    amount,
  };
}
