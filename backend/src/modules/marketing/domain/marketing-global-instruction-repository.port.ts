export type MarketingGlobalInstructionRecord = {
  id: string;
  version: number;
  content: string;
  isActive: boolean;
};

export abstract class MarketingGlobalInstructionRepository {
  abstract findActive(): Promise<MarketingGlobalInstructionRecord | null>;

  abstract getNextVersionNumber(): Promise<number>;

  abstract create(input: {
    version: number;
    content: string;
    isActive: boolean;
  }): Promise<MarketingGlobalInstructionRecord>;

  abstract deactivateAll(): Promise<void>;
}
