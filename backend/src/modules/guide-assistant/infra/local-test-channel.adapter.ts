import { Injectable, Logger } from '@nestjs/common';

import {
  MessagingChannelPort,
  type OutboundMessage,
} from '~/modules/guide-assistant/application/gateways/messaging-channel.port';

@Injectable()
export class LocalTestChannelAdapter extends MessagingChannelPort {
  private readonly logger = new Logger(LocalTestChannelAdapter.name);

  async sendMessage(message: OutboundMessage): Promise<void> {
    this.logger.debug(
      `LOCAL_TEST outbound conversation=${message.conversationId} text=${message.reply.text.slice(0, 120)}`,
    );
  }
}
