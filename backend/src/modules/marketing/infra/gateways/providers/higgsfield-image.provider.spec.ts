import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';

import { HiggsfieldProviderError } from '~/modules/marketing/infra/gateways/providers/higgsfield-http.errors';
import { HiggsfieldImageProvider } from '~/modules/marketing/infra/gateways/providers/higgsfield-image.provider';

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);

function createConfigService(overrides: Record<string, string | number> = {}) {
  const values: Record<string, string | number> = {
    HIGGSFIELD_API_KEY_ID: 'key-id',
    HIGGSFIELD_API_KEY_SECRET: 'key-secret',
    HIGGSFIELD_POLL_INTERVAL_MS: 1,
    HIGGSFIELD_POLL_TIMEOUT_MS: 5_000,
    ...overrides,
  };

  return {
    get: vi.fn((key: string, defaultValue?: unknown) =>
      values[key] ?? defaultValue,
    ),
    getOrThrow: vi.fn((key: string) => {
      const value = values[key];
      if (value === undefined) {
        throw new Error(`Missing config ${key}`);
      }
      return value;
    }),
  } as unknown as ConfigService;
}

describe('HiggsfieldImageProvider', () => {
  it('submits, polls until completed, and downloads image bytes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'queued',
            request_id: 'req-1',
            status_url: 'https://platform.higgsfield.ai/requests/req-1/status',
            cancel_url: 'https://platform.higgsfield.ai/requests/req-1/cancel',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'completed',
            request_id: 'req-1',
            images: [{ url: 'https://cdn.example.com/output.png' }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(PNG_BYTES, { status: 200 }));

    const provider = new HiggsfieldImageProvider(createConfigService(), fetchMock);

    const images = await provider.generate({
      prompt: 'Summer promo',
      palette: { colors: ['#18181b'] },
      aspectRatio: '1:1',
      variations: 1,
    });

    expect(images).toEqual([{ bytes: PNG_BYTES, contentType: 'image/png' }]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('throws when generation fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'queued',
            request_id: 'req-1',
            status_url: 'https://platform.higgsfield.ai/requests/req-1/status',
            cancel_url: 'https://platform.higgsfield.ai/requests/req-1/cancel',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'failed',
            request_id: 'req-1',
            error: 'provider error',
          }),
          { status: 200 },
        ),
      );

    const provider = new HiggsfieldImageProvider(createConfigService(), fetchMock);

    await expect(
      provider.generate({
        prompt: 'Fail case',
        palette: { colors: [] },
        aspectRatio: '9:16',
        variations: 1,
      }),
    ).rejects.toBeInstanceOf(HiggsfieldProviderError);
  });

  it('maps http errors from submit', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Unauthorized' }), { status: 401 }),
    );

    const provider = new HiggsfieldImageProvider(createConfigService(), fetchMock);

    await expect(
      provider.generate({
        prompt: 'Unauthorized',
        palette: { colors: [] },
        aspectRatio: '4:5',
        variations: 1,
      }),
    ).rejects.toThrow(/401/);
  });
});
