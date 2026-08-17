export abstract class CollectionQuotaRepository {
  abstract getCurrentCount(cityId: string, periodYm: string): Promise<number>;

  abstract increment(
    cityId: string,
    periodYm: string,
    amount?: number,
  ): Promise<number>;
}
