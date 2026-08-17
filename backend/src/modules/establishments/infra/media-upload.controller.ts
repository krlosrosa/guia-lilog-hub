import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Optional,
  Param,
  Put,
  Query,
  Req,
  StreamableFile,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { Public } from '~/core/decorators/public.decorator';
import {
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_TOO_LARGE_REASON,
} from '~/modules/media/domain/media-reason-codes';
import { LocalMediaStorageAdapter } from '~/modules/media/infra/local-media-storage.adapter';

@ApiTags('media')
@Controller('v1/media')
export class MediaUploadController {
  constructor(
    @Optional()
    private readonly localMediaStorage: LocalMediaStorageAdapter | null,
  ) {}

  @Public()
  @Get('{*path}')
  async serveMedia(@Param('path') storageKey: string | string[]): Promise<StreamableFile> {
    const adapter = this.requireLocalAdapter();
    const normalizedKey = Array.isArray(storageKey)
      ? storageKey.join('/')
      : storageKey;
    const decodedKey = decodeURIComponent(normalizedKey);
    const object = await adapter.readPublicObject(decodedKey);

    if (!object) {
      throw new NotFoundException();
    }

    return new StreamableFile(object.buffer, {
      type: object.contentType,
      disposition: 'inline',
    });
  }

  @Public()
  @Put('upload')
  async upload(
    @Query('token') token: string,
    @Req() request: Request,
  ): Promise<{ uploaded: true; storageKey: string }> {
    const adapter = this.requireLocalAdapter();

    if (!token) {
      throw new UnauthorizedException({ reason: 'UPLOAD_TOKEN_INVALID' });
    }

    const payload = adapter.verifyUploadToken(token);
    if (!payload) {
      throw new UnauthorizedException({ reason: 'UPLOAD_TOKEN_INVALID' });
    }

    const contentType = request.headers['content-type'];
    if (contentType && contentType !== payload.contentType) {
      throw new BadRequestException({ reason: MEDIA_INVALID_TYPE_REASON });
    }

    const data = await this.readRequestBody(request);

    if (data.length > payload.maxSizeBytes) {
      throw new BadRequestException({ reason: MEDIA_TOO_LARGE_REASON });
    }

    await adapter.writeObject(payload.storageKey, data);

    return { uploaded: true, storageKey: payload.storageKey };
  }

  private requireLocalAdapter(): LocalMediaStorageAdapter {
    if (!this.localMediaStorage) {
      // Local proxy endpoints are disabled when STORAGE_DRIVER=s3 (direct R2 uploads).
      throw new NotFoundException();
    }

    return this.localMediaStorage;
  }

  private readRequestBody(request: Request): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];

      request.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      request.on('end', () => {
        resolve(Buffer.concat(chunks));
      });

      request.on('error', reject);
    });
  }
}
