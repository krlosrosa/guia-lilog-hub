import { beforeEach, describe, expect, it, vi } from 'vitest';

const sendGAEvent = vi.fn();

vi.mock('@next/third-parties/google', () => ({
  sendGAEvent: (...args: unknown[]) => sendGAEvent(...args),
}));

describe('track', () => {
  beforeEach(() => {
    sendGAEvent.mockClear();
  });

  it('forwards typed events to sendGAEvent', async () => {
    const { track } = await import('~/lib/analytics/track');

    track('owner_checkout_completed', {
      billing_type: 'card',
      item_type: 'base',
      value: 49.9,
    });

    expect(sendGAEvent).toHaveBeenCalledWith('event', 'owner_checkout_completed', {
      billing_type: 'card',
      item_type: 'base',
      value: 49.9,
    });
  });

  it('forwards hosted checkout funnel events', async () => {
    const { track } = await import('~/lib/analytics/track');

    track('owner_checkout_redirected', {
      item_type: 'base',
      value: 79.9,
    });
    track('owner_checkout_returned', { checkout_result: 'processing' });

    expect(sendGAEvent).toHaveBeenCalledWith('event', 'owner_checkout_redirected', {
      item_type: 'base',
      value: 79.9,
    });
    expect(sendGAEvent).toHaveBeenCalledWith('event', 'owner_checkout_returned', {
      checkout_result: 'processing',
    });
  });

  it('supports events without params', async () => {
    const { track } = await import('~/lib/analytics/track');

    track('franchisee_commission_viewed', {});

    expect(sendGAEvent).toHaveBeenCalledWith(
      'event',
      'franchisee_commission_viewed',
      {},
    );
  });

  it('supports admin catalog updates', async () => {
    const { track } = await import('~/lib/analytics/track');

    track('admin_pricing_catalog_updated', {
      config_target: 'city_price',
    });

    expect(sendGAEvent).toHaveBeenCalledWith(
      'event',
      'admin_pricing_catalog_updated',
      { config_target: 'city_price' },
    );
  });

  it('forwards owner review analytics events', async () => {
    const { track } = await import('~/lib/analytics/track');

    track('owner_reviews_viewed', { review_state: 'with_reviews' });
    track('owner_review_filter_applied', { review_filter: 'unanswered' });
    track('owner_review_reply_submitted', { review_rating: 5 });
    track('owner_review_reply_updated', {});
    track('owner_review_reported', { review_report_reason: 'offensive' });

    expect(sendGAEvent).toHaveBeenCalledWith('event', 'owner_reviews_viewed', {
      review_state: 'with_reviews',
    });
    expect(sendGAEvent).toHaveBeenCalledWith(
      'event',
      'owner_review_filter_applied',
      { review_filter: 'unanswered' },
    );
    expect(sendGAEvent).toHaveBeenCalledWith(
      'event',
      'owner_review_reply_submitted',
      { review_rating: 5 },
    );
    expect(sendGAEvent).toHaveBeenCalledWith('event', 'owner_review_reply_updated', {});
    expect(sendGAEvent).toHaveBeenCalledWith('event', 'owner_review_reported', {
      review_report_reason: 'offensive',
    });
  });
});
