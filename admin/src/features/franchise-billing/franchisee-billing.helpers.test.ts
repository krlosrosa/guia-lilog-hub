import { describe, expect, it } from 'vitest';

import {
  buildWhatsAppUrl,
  clientStatusFilterMatches,
  estimateBilledVolume,
  formatClientBillingStatusLabel,
  formatCommissionStatusLabel,
  formatCommissionSummaryCaption,
  formatMoneyValue,
  getCurrentMonthDateRange,
  normalizeFranchiseeCommissionsSummary,
  sortCommissionRows,
  summarizeClientStatuses,
  toAnalyticsClientPaymentStatus,
} from '~/features/franchise-billing/franchisee-billing.helpers';
import type { FranchiseeClientListItemDto } from '~/features/franchise-billing/franchisee-billing.types';

describe('franchisee-billing.helpers', () => {
  it('estimates billed volume from commission revenue and rate', () => {
    expect(estimateBilledVolume(1240, 20)).toBe(6200);
    expect(estimateBilledVolume(0, 20)).toBe(0);
  });

  it('formats commission and client status labels', () => {
    expect(formatCommissionStatusLabel('SETTLED')).toBe('Recebida na carteira');
    expect(formatCommissionStatusLabel('CONFIRMED')).toBe(
      'Confirmada (aguardando liquidação)',
    );
    expect(formatClientBillingStatusLabel('GRACE')).toBe('Em carência');
  });

  it('formats commission summary caption with received and confirmed totals', () => {
    expect(
      formatCommissionSummaryCaption({
        payingClientsCount: 2,
        receivedRevenue: 100,
        confirmedRevenue: 40,
      }),
    ).toBe(
      `2 cliente(s) com repasse · ${formatMoneyValue(100)} recebida · ${formatMoneyValue(40)} confirmada`,
    );
  });

  it('normalizes legacy summary payloads missing receivedRevenue', () => {
    expect(
      normalizeFranchiseeCommissionsSummary({
        commissionedRevenue: 154.28,
        payingClientsCount: 4,
      }),
    ).toEqual({
      commissionedRevenue: 154.28,
      receivedRevenue: 154.28,
      confirmedRevenue: 0,
      payingClientsCount: 4,
    });
  });

  it('builds whatsapp url with encoded message', () => {
    const url = buildWhatsAppUrl(
      '14991234567',
      'Carlos Silva',
      'Restaurante Sabor Bauru',
      'Bauru/SP',
    );

    expect(url).toContain('https://wa.me/5514991234567');
    expect(url).toContain('Carlos%20Silva');
  });

  it('filters and summarizes client statuses', () => {
    const clients: FranchiseeClientListItemDto[] = [
      {
        establishmentId: '1',
        establishmentName: 'A',
        ownerName: 'Owner A',
        ownerPhone: null,
        billingStatus: 'ACTIVE',
        contractedModules: [],
      },
      {
        establishmentId: '2',
        establishmentName: 'B',
        ownerName: 'Owner B',
        ownerPhone: null,
        billingStatus: 'TRIAL',
        contractedModules: [],
      },
      {
        establishmentId: '3',
        establishmentName: 'C',
        ownerName: 'Owner C',
        ownerPhone: null,
        billingStatus: 'GRACE',
        contractedModules: [],
      },
    ];

    expect(clientStatusFilterMatches(clients[1], 'TRIAL')).toBe(true);
    expect(clientStatusFilterMatches(clients[0], 'GRACE')).toBe(false);
    expect(summarizeClientStatuses(clients)).toEqual({
      total: 3,
      active: 1,
      trial: 1,
      grace: 1,
    });
  });

  it('sorts commission rows by date descending by default helper input', () => {
    const sorted = sortCommissionRows(
      [
        {
          id: '1',
          date: '2026-08-01T10:00:00.000Z',
          establishmentId: 'e1',
          establishmentName: 'A',
          billingType: 'PIX',
          transactionAmount: 99,
          rate: 20,
          commissionAmount: 19.8,
          status: 'SETTLED',
        },
        {
          id: '2',
          date: '2026-08-13T10:00:00.000Z',
          establishmentId: 'e2',
          establishmentName: 'B',
          billingType: 'CREDIT_CARD',
          transactionAmount: 99,
          rate: 20,
          commissionAmount: 19.8,
          status: 'PENDING',
        },
      ],
      { sortBy: 'date', sortOrder: 'desc' },
    );

    expect(sorted[0]?.id).toBe('2');
  });

  it('maps analytics client payment status', () => {
    expect(toAnalyticsClientPaymentStatus('GRACE')).toBe('grace');
    expect(toAnalyticsClientPaymentStatus('TRIAL')).toBe('trial');
  });

  it('returns current month date range', () => {
    const range = getCurrentMonthDateRange();
    expect(range.dateFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(range.dateTo).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
