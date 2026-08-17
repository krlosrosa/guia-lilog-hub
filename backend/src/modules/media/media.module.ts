import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';
import { LocalMediaStorageAdapter } from '~/modules/media/infra/local-media-storage.adapter';
import { S3MediaStorageAdapter } from '~/modules/media/infra/s3-media-storage.adapter';

@Module({
  providers: [
    {
      provide: MediaStoragePort,
      useFactory: (configService: ConfigService) => {
        const driver = configService.get<string>('STORAGE_DRIVER', 'local');

        if (driver === 'local') {
          return new LocalMediaStorageAdapter(configService);
        }

        if (driver === 's3') {
          return new S3MediaStorageAdapter(configService);
        }

        throw new Error(
          `STORAGE_DRIVER "${driver}" is not supported. Use "local" or "s3".`,
        );
      },
      inject: [ConfigService],
    },
    {
      provide: LocalMediaStorageAdapter,
      useFactory: (configService: ConfigService) => {
        if (configService.get<string>('STORAGE_DRIVER', 'local') !== 'local') {
          return null;
        }

        return new LocalMediaStorageAdapter(configService);
      },
      inject: [ConfigService],
    },
  ],
  exports: [MediaStoragePort, LocalMediaStorageAdapter],
})
export class MediaModule {}
