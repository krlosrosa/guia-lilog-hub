import { describe, expect, it } from 'vitest';

import {
  buildSoulGenerationPayload,
  isAllowedHiggsfieldDownloadUrl,
  parseSoulStatusResponse,
  parseSoulSubmitResponse,
} from '~/modules/marketing/infra/gateways/providers/higgsfield-http.mapper';

describe('higgsfield-http.mapper', () => {
  it('builds soul generation payload with clamped num_images', () => {
    expect(
      buildSoulGenerationPayload({
        prompt: 'Editorial portrait',
        aspectRatio: '4:5',
        numImages: 8,
        resolution: '2K',
      }),
    ).toEqual({
      prompt: 'Editorial portrait',
      num_images: 4,
      resolution: '2K',
      aspect_ratio: '4:5',
    });
  });

  it('parses submit response', () => {
    expect(
      parseSoulSubmitResponse({
        status: 'queued',
        request_id: 'req-1',
        status_url: 'https://platform.higgsfield.ai/requests/req-1/status',
        cancel_url: 'https://platform.higgsfield.ai/requests/req-1/cancel',
      }),
    ).toEqual({
      status: 'queued',
      request_id: 'req-1',
      status_url: 'https://platform.higgsfield.ai/requests/req-1/status',
      cancel_url: 'https://platform.higgsfield.ai/requests/req-1/cancel',
    });
  });

  it('parses completed status with image urls', () => {
    expect(
      parseSoulStatusResponse({
        status: 'completed',
        request_id: 'req-1',
        images: [{ url: 'https://cdn.higgsfield.ai/output.png' }],
      }),
    ).toEqual({
      status: 'completed',
      request_id: 'req-1',
      status_url: undefined,
      cancel_url: undefined,
      error: null,
      images: [{ url: 'https://cdn.higgsfield.ai/output.png' }],
    });
  });

  it('allows https CDN urls and blocks private/local hosts', () => {
    expect(
      isAllowedHiggsfieldDownloadUrl('https://cdn.example.com/output.png'),
    ).toBe(true);
    expect(
      isAllowedHiggsfieldDownloadUrl('https://d123.cloudfront.net/output.webp'),
    ).toBe(true);
    expect(isAllowedHiggsfieldDownloadUrl('http://cdn.example.com/file.png')).toBe(
      false,
    );
    expect(isAllowedHiggsfieldDownloadUrl('https://localhost/file.png')).toBe(false);
    expect(isAllowedHiggsfieldDownloadUrl('https://192.168.0.5/file.png')).toBe(
      false,
    );
  });
});
