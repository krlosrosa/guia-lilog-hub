import { BullModule } from '@nestjs/bullmq';
import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { parseRedisConnection } from './queue.config';
import {
  DEFAULT_JOB_OPTIONS,
  QUEUE_NAMES,
  buildQueuePrefix,
  isQueueWorkersEnabled,
} from './queue.constants';

function buildEnabledQueueImports() {
  return [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const redisUrl = configService.getOrThrow<string>('REDIS_URL');
        const nodeEnv = configService.get<string>('NODE_ENV', 'dev');

        return {
          connection: parseRedisConnection(redisUrl),
          prefix: buildQueuePrefix(nodeEnv),
          defaultJobOptions: DEFAULT_JOB_OPTIONS,
        };
      },
    }),
    BullModule.registerQueue(
      {
        name: QUEUE_NAMES.ASAAS_WEBHOOKS,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      },
      {
        name: QUEUE_NAMES.BILLING_MAINTENANCE,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      },
      {
        name: QUEUE_NAMES.SPLIT_SYNC,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      },
      {
        name: QUEUE_NAMES.MARKETING_IMAGE_GEN,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      },
      {
        name: QUEUE_NAMES.SEMANTIC_INDEX,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      },
    ),
  ];
}

@Module({})
export class QueueModule {
  static register(): DynamicModule {
    const workersEnabled = isQueueWorkersEnabled(process.env);
    const imports = workersEnabled ? buildEnabledQueueImports() : [];

    return {
      module: QueueModule,
      imports,
      exports: workersEnabled ? [BullModule] : [],
    };
  }
}
