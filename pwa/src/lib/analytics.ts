'use client';

import { sendGAEvent } from '@next/third-parties/google';

const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();

export type AnalyticsEventName =
  | 'pwa_cinema_tab_view'
  | 'pwa_cinema_ticket_click'
  | 'pwa_cinema_clear_filters'
  | 'pwa_cinema_week_changed';

export function trackAnalyticsEvent(
  eventName: AnalyticsEventName,
  params?: Record<string, string | number | boolean | undefined>,
): void {
  if (!measurementId) {
    return;
  }

  const payload = Object.fromEntries(
    Object.entries(params ?? {}).filter(([, value]) => value !== undefined),
  );

  sendGAEvent('event', eventName, payload);
}

export function isAnalyticsEnabled(): boolean {
  return Boolean(measurementId);
}
