import { Inject, Injectable } from '@nestjs/common';

import {
  normalizeHost,
  SiteProgrammingAdapter,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-programming-adapter.port';

export const SITE_PROGRAMMING_ADAPTERS = Symbol('SITE_PROGRAMMING_ADAPTERS');
export const CINEMA_SITE_ADAPTERS = SITE_PROGRAMMING_ADAPTERS;

function hostFromUrl(url: string): string | null {
  try {
    return normalizeHost(new URL(url).hostname);
  } catch {
    return null;
  }
}

@Injectable()
export class SiteAdapterRegistry {
  constructor(
    @Inject(SITE_PROGRAMMING_ADAPTERS)
    private readonly adapters: readonly SiteProgrammingAdapter[],
  ) {}

  resolveByHost(host: string): SiteProgrammingAdapter | null {
    const normalized = normalizeHost(host);
    if (normalized.length === 0) {
      return null;
    }

    return this.adapters.find((adapter) => adapter.matches(normalized)) ?? null;
  }

  resolveByUrl(url: string): SiteProgrammingAdapter | null {
    const host = hostFromUrl(url);
    return host ? this.resolveByHost(host) : null;
  }

  resolve(url: string): SiteProgrammingAdapter | null {
    return this.resolveByUrl(url);
  }

  hasProgrammingSignals(url: string, html: string): boolean {
    return this.resolveByUrl(url)?.hasProgrammingSignals(html) ?? false;
  }
}
