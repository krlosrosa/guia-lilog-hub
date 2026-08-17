export const SEMANTIC_INDEX_JOB_NAME = 'semantic-index';

export type SemanticIndexJobData = {
  establishmentId: string;
};

export abstract class SemanticIndexJobEnqueuer {
  abstract enqueue(data: SemanticIndexJobData): Promise<void>;

  async enqueueMany(establishmentIds: string[]): Promise<void> {
    for (const establishmentId of establishmentIds) {
      await this.enqueue({ establishmentId });
    }
  }
}
