export type MarketingPostImageRecord = {
  id: string;
  postId: string;
  storageKey: string;
  aspectRatio: string;
  variationIndex: number;
};

export abstract class MarketingPostImageRepository {
  abstract listByPostId(postId: string): Promise<MarketingPostImageRecord[]>;

  abstract create(input: {
    postId: string;
    storageKey: string;
    aspectRatio: string;
    variationIndex: number;
  }): Promise<MarketingPostImageRecord>;

  abstract deleteByPostId(postId: string): Promise<void>;
}
