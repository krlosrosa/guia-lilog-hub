export type BrandColorPalette = {
  colors: string[];
};

export type GeneratedImage = {
  bytes: Buffer;
  contentType: string;
};

export type AiCapability = 'text' | 'image' | 'embedding';

export type AiUsageRecord = {
  capability: AiCapability;
  consumer: string;
  model: string;
  tokens?: number;
};
