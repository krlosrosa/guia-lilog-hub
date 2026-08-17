import type { JobsOptions } from 'bullmq';

export const QUEUE_NAMES = {
  ASAAS_WEBHOOKS: 'asaas-webhooks',
  BILLING_MAINTENANCE: 'billing-maintenance',
  SPLIT_SYNC: 'split-sync',
  MARKETING_IMAGE_GEN: 'marketing-image-gen',
  SEMANTIC_INDEX: 'semantic-index',
  CINEMA_COLLECTION: 'cinema-collection',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 1_000,
  },
  removeOnComplete: true,
  removeOnFail: false,
};

export function buildQueuePrefix(nodeEnv: string): string {
  return `${nodeEnv}:guia-comercial`;
}

type QueueWorkersEnv = {
  NODE_ENV?: string;
  QUEUE_WORKERS_ENABLED?: string;
};

export function isQueueWorkersEnabled(env: QueueWorkersEnv): boolean {
  const explicitFlag = env.QUEUE_WORKERS_ENABLED?.trim().toLowerCase();

  if (explicitFlag === 'false') {
    return false;
  }

  if (explicitFlag === 'true') {
    return true;
  }

  return (env.NODE_ENV ?? 'dev') !== 'test';
}
