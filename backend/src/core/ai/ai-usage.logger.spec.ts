import { Logger } from '@nestjs/common';

import { AiUsageLogger } from '~/core/ai/ai-usage.logger';

describe('AiUsageLogger', () => {
  it('logs capability, consumer, model and tokens without prompt content', () => {
    const logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const logger = new AiUsageLogger();

    logger.logUsage({
      capability: 'embedding',
      consumer: 'discovery',
      model: 'text-embedding-3-small',
      tokens: 42,
    });

    expect(logSpy).toHaveBeenCalledWith({
      capability: 'embedding',
      consumer: 'discovery',
      model: 'text-embedding-3-small',
      tokens: 42,
    });

    logSpy.mockRestore();
  });
});
