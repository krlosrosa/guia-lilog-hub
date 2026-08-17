import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@next/third-parties/google', () => ({
  sendGAEvent: vi.fn(),
}));

describe('analytics', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('no-ops when measurement id is absent', async () => {
    vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', '');
    const { trackAnalyticsEvent, isAnalyticsEnabled } = await import('~/lib/analytics');
    const { sendGAEvent } = await import('@next/third-parties/google');

    trackAnalyticsEvent('pwa_cinema_tab_view');

    expect(isAnalyticsEnabled()).toBe(false);
    expect(sendGAEvent).not.toHaveBeenCalled();
  });

  it('sends event when measurement id is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', 'G-TEST123');
    const { trackAnalyticsEvent } = await import('~/lib/analytics');
    const { sendGAEvent } = await import('@next/third-parties/google');

    trackAnalyticsEvent('pwa_cinema_week_changed', { week_direction: 'next' });

    expect(sendGAEvent).toHaveBeenCalledWith('event', 'pwa_cinema_week_changed', {
      week_direction: 'next',
    });
  });
});
