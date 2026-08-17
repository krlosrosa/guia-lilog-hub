import { createHmac } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SenderRefHasher {
  constructor(private readonly configService: ConfigService) {}

  hash(senderId: string): string {
    const salt = this.configService.getOrThrow<string>(
      'GUIDE_ASSISTANT_SENDER_REF_SALT',
    );

    return createHmac('sha256', salt).update(senderId.trim()).digest('hex');
  }
}
