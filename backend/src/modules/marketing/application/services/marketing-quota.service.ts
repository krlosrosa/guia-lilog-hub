import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MarketingQuotaRepository } from '~/modules/marketing/domain/marketing-quota-repository.port';
import { MARKETING_QUOTA_EXCEEDED_REASON } from '~/modules/marketing/domain/marketing-reason-codes';

export function getCurrentPeriodYm(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

@Injectable()
export class MarketingQuotaService {
  constructor(
    private readonly quotaRepository: MarketingQuotaRepository,
    private readonly configService: ConfigService,
  ) {}

  getMonthlyLimit(): number {
    return this.configService.get<number>('MARKETING_MONTHLY_QUOTA', 200);
  }

  async checkAndIncrement(
    franchiseeId: string,
    amount = 1,
  ): Promise<
    | { allowed: true; currentCount: number }
    | { allowed: false; reason: typeof MARKETING_QUOTA_EXCEEDED_REASON }
  > {
    const periodYm = getCurrentPeriodYm();
    const currentCount = await this.quotaRepository.getCurrentCount(
      franchiseeId,
      periodYm,
    );
    const limit = this.getMonthlyLimit();

    if (currentCount + amount > limit) {
      return { allowed: false, reason: MARKETING_QUOTA_EXCEEDED_REASON };
    }

    const newCount = await this.quotaRepository.increment(
      franchiseeId,
      periodYm,
      amount,
    );

    return { allowed: true, currentCount: newCount };
  }
}
