import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON } from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CollectionQuotaRepository } from '~/modules/cinema-agenda/domain/collection-quota-repository.port';

export function getCurrentPeriodYm(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

@Injectable()
export class CinemaCollectionQuotaService {
  constructor(
    private readonly quotaRepository: CollectionQuotaRepository,
    private readonly configService: ConfigService,
  ) {}

  getMonthlyLimit(): number {
    return this.configService.get<number>('CINEMA_COLLECTION_MONTHLY_QUOTA', 30);
  }

  async getUsage(cityId: string): Promise<{ quotaUsed: number; quotaLimit: number }> {
    const periodYm = getCurrentPeriodYm();
    const quotaUsed = await this.quotaRepository.getCurrentCount(cityId, periodYm);

    return {
      quotaUsed,
      quotaLimit: this.getMonthlyLimit(),
    };
  }

  async checkAndIncrement(
    cityId: string,
    amount = 1,
  ): Promise<
    | { allowed: true; currentCount: number }
    | { allowed: false; reason: typeof CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON }
  > {
    const periodYm = getCurrentPeriodYm();
    const currentCount = await this.quotaRepository.getCurrentCount(
      cityId,
      periodYm,
    );
    const limit = this.getMonthlyLimit();

    if (currentCount + amount > limit) {
      return { allowed: false, reason: CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON };
    }

    const newCount = await this.quotaRepository.increment(
      cityId,
      periodYm,
      amount,
    );

    return { allowed: true, currentCount: newCount };
  }
}
