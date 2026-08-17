import { ConfigService } from '@nestjs/config';
import { vi } from 'vitest';

import { NotifyTrialEndingUseCase } from '~/modules/billing/application/use-cases/notify-trial-ending/notify-trial-ending.use-case';
import type { TrialEndingNotifier } from '~/modules/billing/domain/trial-ending-notifier.port';
import type { TrialMaintenanceCandidate } from '~/modules/billing/domain/trial-maintenance-query.port';
import type { TrialMaintenanceQueryRepository } from '~/modules/billing/domain/trial-maintenance-query.port';
import type { TrialNotificationLedger } from '~/modules/billing/domain/trial-notification-ledger.port';

describe('NotifyTrialEndingUseCase', () => {
  const referenceDate = new Date('2026-08-13T12:00:00.000Z');

  function buildUseCase(input: {
    candidates: TrialMaintenanceCandidate[];
    ledger?: TrialNotificationLedger;
    notifier?: TrialEndingNotifier;
  }) {
    const trialMaintenanceQueryRepository: TrialMaintenanceQueryRepository = {
      findCandidatesWithoutActiveBase: vi.fn(async () => input.candidates),
    };

    const recordedKeys = new Set<string>();
    const trialNotificationLedger: TrialNotificationLedger =
      input.ledger ??
      ({
        tryRecord: vi.fn(async ({ establishmentId, notificationKey }) => {
          const dedupeKey = `${establishmentId}:${notificationKey}`;
          if (recordedKeys.has(dedupeKey)) {
            return false;
          }
          recordedKeys.add(dedupeKey);
          return true;
        }),
      } satisfies TrialNotificationLedger);

    const endingCalls: Array<{ establishmentId: string; daysRemaining: number }> =
      [];
    const expiredCalls: string[] = [];

    const trialEndingNotifier: TrialEndingNotifier =
      input.notifier ??
      ({
        notifyTrialEnding: vi.fn(async (payload) => {
          endingCalls.push(payload);
        }),
        notifyTrialExpired: vi.fn(async (payload) => {
          expiredCalls.push(payload.establishmentId);
        }),
      } satisfies TrialEndingNotifier);

    const configService = {
      get: vi.fn((_key: string, defaultValue: number) => defaultValue),
    } as unknown as ConfigService;

    const useCase = new NotifyTrialEndingUseCase(
      configService,
      trialMaintenanceQueryRepository,
      trialNotificationLedger,
      trialEndingNotifier,
    );

    return {
      useCase,
      endingCalls,
      expiredCalls,
      trialEndingNotifier,
    };
  }

  it('notifies owners at configured trial thresholds only once per day', async () => {
    const trialEndsInSevenDays = new Date('2026-08-05T00:00:00.000Z');

    const { useCase, endingCalls } = buildUseCase({
      candidates: [
        {
          establishmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          ownerId: '33333333-3333-4333-8333-333333333333',
          cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          createdAt: trialEndsInSevenDays,
          cityHasPrice: true,
          isActive: true,
          isComplete: true,
        },
      ],
    });

    const firstRun = await useCase.execute({ referenceDate });
    expect(firstRun.endingNotificationsSent).toBe(1);
    expect(endingCalls).toHaveLength(1);
    expect(endingCalls[0]?.daysRemaining).toBe(7);

    const secondRun = await useCase.execute({ referenceDate });
    expect(secondRun.endingNotificationsSent).toBe(0);
    expect(endingCalls).toHaveLength(1);
  });

  it('marks trial expired for establishments past trial without subscription', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z');

    const { useCase, expiredCalls } = buildUseCase({
      candidates: [
        {
          establishmentId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          ownerId: '44444444-4444-4444-8444-444444444444',
          cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          createdAt,
          cityHasPrice: true,
          isActive: true,
          isComplete: true,
        },
      ],
    });

    const result = await useCase.execute({ referenceDate });
    expect(result.expiredNotificationsSent).toBe(1);
    expect(expiredCalls).toEqual(['ffffffff-ffff-4fff-8fff-ffffffffffff']);
  });
});
