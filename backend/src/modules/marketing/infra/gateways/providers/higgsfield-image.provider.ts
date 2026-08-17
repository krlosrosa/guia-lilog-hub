import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  AiImageProviderPort,
  type GeneratedImage,
} from '~/modules/marketing/application/gateways/providers/ai-image.provider.abstract';
import { buildMarketingImagePrompt } from '~/modules/marketing/application/helpers/build-marketing-image-prompt';
import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';
import {
  createHiggsfieldHttpError,
  createHiggsfieldNetworkError,
  extractHiggsfieldErrorMessage,
  HiggsfieldProviderError,
} from '~/modules/marketing/infra/gateways/providers/higgsfield-http.errors';
import {
  buildSoulGenerationPayload,
  HIGGSFIELD_DEFAULT_BASE_URL,
  HIGGSFIELD_DEFAULT_POLL_INTERVAL_MS,
  HIGGSFIELD_DEFAULT_POLL_TIMEOUT_MS,
  HIGGSFIELD_DEFAULT_SOUL_ENDPOINT,
  HIGGSFIELD_REQUEST_TIMEOUT_MS,
  isAllowedHiggsfieldDownloadUrl,
  parseSoulStatusResponse,
  parseSoulSubmitResponse,
  serializeForLog,
  sleep,
  type HiggsfieldResolution,
} from '~/modules/marketing/infra/gateways/providers/higgsfield-http.mapper';
import { detectMediaContentType } from '~/modules/media/domain/media-mime.util';
import { MEDIA_ALLOWED_CONTENT_TYPES } from '~/modules/media/domain/media.constants';

type FetchFn = typeof fetch;

@Injectable()
export class HiggsfieldImageProvider extends AiImageProviderPort {
  private readonly logger = new Logger(HiggsfieldImageProvider.name);
  private readonly baseUrl: string;
  private readonly soulEndpoint: string;
  private readonly apiKeyId: string;
  private readonly apiKeySecret: string;
  private readonly resolution: HiggsfieldResolution;
  private readonly pollIntervalMs: number;
  private readonly pollTimeoutMs: number;
  private readonly fetchFn: FetchFn;

  constructor(
    configService: ConfigService,
    @Optional() fetchFn?: FetchFn,
  ) {
    super();
    this.baseUrl = configService
      .get<string>('HIGGSFIELD_BASE_URL', HIGGSFIELD_DEFAULT_BASE_URL)
      .replace(/\/$/, '');
    this.soulEndpoint = configService.get<string>(
      'HIGGSFIELD_SOUL_ENDPOINT',
      HIGGSFIELD_DEFAULT_SOUL_ENDPOINT,
    );
    this.apiKeyId = configService.getOrThrow<string>('HIGGSFIELD_API_KEY_ID');
    this.apiKeySecret = configService.getOrThrow<string>('HIGGSFIELD_API_KEY_SECRET');
    this.resolution = configService.get<HiggsfieldResolution>(
      'HIGGSFIELD_RESOLUTION',
      '2K',
    );
    this.pollIntervalMs = this.readPositiveInt(
      configService,
      'HIGGSFIELD_POLL_INTERVAL_MS',
      HIGGSFIELD_DEFAULT_POLL_INTERVAL_MS,
    );
    this.pollTimeoutMs = this.readPositiveInt(
      configService,
      'HIGGSFIELD_POLL_TIMEOUT_MS',
      HIGGSFIELD_DEFAULT_POLL_TIMEOUT_MS,
    );
    this.fetchFn = fetchFn ?? fetch;
  }

  private readPositiveInt(
    configService: ConfigService,
    key: string,
    defaultValue: number,
  ): number {
    const raw = configService.get<number | string>(key, defaultValue);
    const parsed =
      typeof raw === 'number' ? raw : Number.parseInt(String(raw), 10);

    return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultValue;
  }

  async generate(input: {
    prompt: string;
    palette: BrandPalette;
    aspectRatio: '1:1' | '4:5' | '9:16';
    variations: number;
  }): Promise<GeneratedImage[]> {
    const fullPrompt = buildMarketingImagePrompt(input.prompt, input.palette);

    try {
      const submit = await this.submitGeneration({
        prompt: fullPrompt,
        aspectRatio: input.aspectRatio,
        numImages: Math.min(input.variations, 4),
      });

      const completed = await this.pollUntilCompleted(submit.status_url);
      const imageUrls = completed.images?.map((image) => image.url) ?? [];

      if (imageUrls.length === 0) {
        throw new HiggsfieldProviderError('Higgsfield returned no image URLs');
      }

      const images: GeneratedImage[] = [];
      for (const url of imageUrls) {
        images.push(await this.downloadImage(url));
      }

      return images;
    } catch (error) {
      if (error instanceof HiggsfieldProviderError) {
        throw error;
      }

      const message =
        error instanceof Error ? error.message : 'Failed to generate images';
      throw new HiggsfieldProviderError(message, error);
    }
  }

  private get authorizationHeader(): string {
    return `Key ${this.apiKeyId}:${this.apiKeySecret}`;
  }

  private async submitGeneration(input: {
    prompt: string;
    aspectRatio: '1:1' | '4:5' | '9:16';
    numImages: number;
  }) {
    const body = buildSoulGenerationPayload({
      prompt: input.prompt,
      aspectRatio: input.aspectRatio,
      numImages: input.numImages,
      resolution: this.resolution,
    });

    const response = await this.requestJson('POST', this.soulEndpoint, body);
    return parseSoulSubmitResponse(response);
  }

  private async pollUntilCompleted(statusUrl: string) {
    const deadline = Date.now() + this.pollTimeoutMs;

    while (Date.now() < deadline) {
      const status = parseSoulStatusResponse(
        await this.requestJson('GET', statusUrl, undefined, true),
      );

      if (status.status === 'completed') {
        return status;
      }

      if (status.status === 'failed' || status.status === 'canceled' || status.status === 'nsfw') {
        const detail = status.error ?? status.status;
        throw new HiggsfieldProviderError(`Higgsfield generation ${status.status}: ${detail}`);
      }

      await sleep(this.pollIntervalMs);
    }

    throw new HiggsfieldProviderError('Higgsfield generation timed out while polling');
  }

  private async downloadImage(url: string): Promise<GeneratedImage> {
    if (!isAllowedHiggsfieldDownloadUrl(url)) {
      throw new HiggsfieldProviderError('Higgsfield image URL host is not allowed');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), HIGGSFIELD_REQUEST_TIMEOUT_MS);

    try {
      const response = await this.fetchFn(url, {
        method: 'GET',
        signal: controller.signal,
      });

      if (!response.ok) {
        throw createHiggsfieldHttpError(
          response.status,
          `Failed to download generated image`,
        );
      }

      const bytes = Buffer.from(await response.arrayBuffer());
      const detected = detectMediaContentType(bytes);

      if (!detected || !MEDIA_ALLOWED_CONTENT_TYPES.includes(detected)) {
        throw new HiggsfieldProviderError(
          'Downloaded image has unsupported or undetectable content type',
        );
      }

      return { bytes, contentType: detected };
    } catch (error) {
      if (error instanceof HiggsfieldProviderError) {
        throw error;
      }

      throw createHiggsfieldNetworkError(error);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async requestJson(
    method: 'GET' | 'POST',
    pathOrUrl: string,
    body?: Record<string, unknown>,
    absoluteUrl = false,
  ): Promise<unknown> {
    const url = absoluteUrl
      ? pathOrUrl
      : `${this.baseUrl}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), HIGGSFIELD_REQUEST_TIMEOUT_MS);

    try {
      const response = await this.fetchFn(url, {
        method,
        headers: {
          Accept: 'application/json',
          Authorization: this.authorizationHeader,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const rawBody = await response.text();
      const parsedBody = this.parseJsonBody(rawBody);

      if (!response.ok) {
        if (response.status >= 400 && response.status < 500) {
          this.logger.warn(
            `Higgsfield ${method} ${url} returned ${response.status}: ${serializeForLog(parsedBody ?? rawBody)}`,
          );
        }

        throw createHiggsfieldHttpError(
          response.status,
          extractHiggsfieldErrorMessage(parsedBody ?? rawBody),
        );
      }

      return parsedBody;
    } catch (error) {
      if (error instanceof HiggsfieldProviderError) {
        throw error;
      }

      throw createHiggsfieldNetworkError(error);
    } finally {
      clearTimeout(timeout);
    }
  }

  private parseJsonBody(rawBody: string): unknown {
    if (!rawBody.trim()) {
      return null;
    }

    try {
      return JSON.parse(rawBody) as unknown;
    } catch {
      return rawBody;
    }
  }
}
