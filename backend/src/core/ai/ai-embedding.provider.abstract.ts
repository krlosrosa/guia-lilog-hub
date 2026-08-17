export type EmbeddedVector = {
  vector: number[];
  tokens: number;
};

export abstract class AiEmbeddingProviderPort {
  abstract embed(inputs: string[]): Promise<EmbeddedVector[]>;

  abstract get model(): string;

  abstract get dimensions(): number;
}
