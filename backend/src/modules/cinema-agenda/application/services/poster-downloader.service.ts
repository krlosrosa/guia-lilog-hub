import { randomUUID } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';

import { SafeHtmlFetcherPort } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';
import { isAllowedMediaContentType } from '~/modules/media/domain/media-key.util';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';
import { type MediaContentType } from '~/modules/media/domain/media.constants';

const POSTER_MAX_BYTES = 5 * 1024 * 1024;

const CONTENT_TYPE_EXTENSION: Record<MediaContentType, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function buildPosterStorageKey(
  cinemaId: string,
  contentType: MediaContentType,
): string {
  const extension = CONTENT_TYPE_EXTENSION[contentType];
  return `cinemas/${cinemaId}/posters/${randomUUID()}${extension}`;
}

@Injectable()
export class PosterDownloaderService {
  private readonly logger = new Logger(PosterDownloaderService.name);

  constructor(
    private readonly fetcher: SafeHtmlFetcherPort,
    private readonly mediaStorage: MediaStoragePort,
  ) {}

  async downloadPoster(
    posterUrl: string,
    cinemaId: string,
  ): Promise<string | null> {
    try {
      const result = await this.fetcher.fetchImage(posterUrl);
      if (!result.ok) {
        this.logger.warn(
          `Poster fetch failed for cinema ${cinemaId}: ${result.reason}`,
        );
        return null;
      }

      if (!isAllowedMediaContentType(result.contentType)) {
        this.logger.warn(
          `Poster rejected for cinema ${cinemaId}: invalid content type`,
        );
        return null;
      }

      const storageKey = buildPosterStorageKey(cinemaId, result.contentType);
      const putResult = await this.mediaStorage.putObject({
        storageKey,
        data: result.data,
        contentType: result.contentType,
        maxSizeBytes: POSTER_MAX_BYTES,
        allowedContentTypes: [result.contentType],
      });

      if (!putResult.valid) {
        this.logger.warn(
          `Poster storage failed for cinema ${cinemaId}: ${putResult.reason}`,
        );
        return null;
      }

      return storageKey;
    } catch (error) {
      this.logger.warn(
        `Poster download error for cinema ${cinemaId}: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      return null;
    }
  }
}
