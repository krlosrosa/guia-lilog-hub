export abstract class MarketingQuotaRepository {
  abstract getCurrentCount(
    franchiseeId: string,
    periodYm: string,
  ): Promise<number>;

  abstract increment(
    franchiseeId: string,
    periodYm: string,
    amount?: number,
  ): Promise<number>;
}
