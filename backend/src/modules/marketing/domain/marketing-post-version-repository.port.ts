export type MarketingPostVersionRecord = {
  id: string;
  postId: string;
  version: number;
  payload: Record<string, unknown>;
  createdAt: Date;
};

export abstract class MarketingPostVersionRepository {
  abstract listByPostId(postId: string): Promise<MarketingPostVersionRecord[]>;

  abstract getLatestVersionNumber(postId: string): Promise<number>;

  abstract create(input: {
    postId: string;
    version: number;
    payload: Record<string, unknown>;
  }): Promise<MarketingPostVersionRecord>;
}
