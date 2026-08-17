import {
  DEFAULT_JOB_OPTIONS,
  QUEUE_NAMES,
  buildQueuePrefix,
  isQueueWorkersEnabled,
} from './queue.constants';

describe('queue.constants', () => {
  it('registers the billing and marketing queues', () => {
    expect(Object.values(QUEUE_NAMES)).toEqual([
      'asaas-webhooks',
      'billing-maintenance',
      'split-sync',
      'marketing-image-gen',
      'semantic-index',
      'cinema-collection',
    ]);
  });

  it('builds an environment-scoped queue prefix', () => {
    expect(buildQueuePrefix('staging')).toBe('staging:guia-comercial');
  });

  it('defaults job options to five exponential retries with completed cleanup', () => {
    expect(DEFAULT_JOB_OPTIONS).toMatchObject({
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 1_000,
      },
      removeOnComplete: true,
      removeOnFail: false,
    });
  });

  describe('isQueueWorkersEnabled', () => {
    it('disables workers in test by default', () => {
      expect(isQueueWorkersEnabled({ NODE_ENV: 'test' })).toBe(false);
    });

    it('enables workers in dev by default', () => {
      expect(isQueueWorkersEnabled({ NODE_ENV: 'dev' })).toBe(true);
    });

    it('respects explicit QUEUE_WORKERS_ENABLED=false', () => {
      expect(
        isQueueWorkersEnabled({
          NODE_ENV: 'dev',
          QUEUE_WORKERS_ENABLED: 'false',
        }),
      ).toBe(false);
    });

    it('respects explicit QUEUE_WORKERS_ENABLED=true in test', () => {
      expect(
        isQueueWorkersEnabled({
          NODE_ENV: 'test',
          QUEUE_WORKERS_ENABLED: 'true',
        }),
      ).toBe(true);
    });
  });
});
