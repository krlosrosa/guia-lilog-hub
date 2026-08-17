import { ConfigService } from '@nestjs/config';

import { LocalTestChannelAdapter } from '~/modules/guide-assistant/infra/local-test-channel.adapter';

describe('LocalTestChannelAdapter', () => {
  it('sendMessage accepts reply without debug fields', async () => {
    const adapter = new LocalTestChannelAdapter();

    await expect(
      adapter.sendMessage({
        channelId: null,
        conversationId: 'conv-1',
        recipientRef: 'hash',
        reply: {
          text: 'ok',
          suggestions: [],
          suggestedEstablishmentIds: [],
          isFallback: false,
        },
      }),
    ).resolves.toBeUndefined();

    expect(
      Object.keys({
        channelId: null,
        conversationId: 'conv-1',
        recipientRef: 'hash',
        reply: {
          text: 'ok',
          suggestions: [],
          suggestedEstablishmentIds: [],
          isFallback: false,
        },
      }).includes('debug'),
    ).toBe(false);
  });
});

describe('SenderRefHasher', () => {
  it('hashes sender identifiers without exposing raw value', async () => {
    const { SenderRefHasher } = await import(
      '~/modules/guide-assistant/domain/sender-ref.hasher'
    );

    const hasher = new SenderRefHasher({
      getOrThrow: () => 'test-guide-assistant-salt',
    } as ConfigService);

    const hash = hasher.hash('11999999999');
    expect(hash).not.toContain('11999999999');
    expect(hash).toHaveLength(64);
  });
});
