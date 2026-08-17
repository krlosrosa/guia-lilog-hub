import 'server-only';

import { headers } from 'next/headers';

export async function getRequestClientIp(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get('x-forwarded-for');

  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) {
      return first;
    }
  }

  const realIp = headerStore.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  return '127.0.0.1';
}
