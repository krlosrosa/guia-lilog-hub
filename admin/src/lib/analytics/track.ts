'use client';

import { sendGAEvent } from '@next/third-parties/google';

import type {
  AnalyticsEventName,
  AnalyticsEventParams,
} from '~/lib/analytics/events';

export function track<E extends AnalyticsEventName>(
  name: E,
  params: AnalyticsEventParams<E>,
): void {
  sendGAEvent('event', name, params);
}
