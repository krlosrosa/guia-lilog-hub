import { Injectable, Logger } from '@nestjs/common';

import type { AiUsageRecord } from '~/core/ai/ai.types';

@Injectable()
export class AiUsageLogger {
  private readonly logger = new Logger(AiUsageLogger.name);

  logUsage(record: AiUsageRecord): void {
    this.logger.log({
      capability: record.capability,
      consumer: record.consumer,
      model: record.model,
      tokens: record.tokens ?? null,
    });
  }
}
