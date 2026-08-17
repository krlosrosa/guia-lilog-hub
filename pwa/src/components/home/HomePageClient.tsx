'use client';

import { MapPin } from 'lucide-react';

import { HomeAdBanner } from '~/components/home/HomeAdBanner';
import { HomeCategoryGrid } from '~/components/home/HomeCategoryGrid';
import { HomeMonthlyOffers } from '~/components/home/HomeMonthlyOffers';
import { HomePremiumHighlights } from '~/components/home/HomePremiumHighlights';
import { HomePromotionStories } from '~/components/home/HomePromotionStories';
import { HomeSearchBar } from '~/components/home/HomeSearchBar';
import { HomeTrendingBusinesses } from '~/components/home/HomeTrendingBusinesses';
import type { PublicEstablishmentDto } from '~/lib/establishments';

interface HomePageClientProps {
  cityLabel: string;
  establishments?: PublicEstablishmentDto[];
}

export function HomePageClient({ cityLabel, establishments = [] }: HomePageClientProps) {
  return (
    <div className="min-h-full space-y-6 pb-6">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-lg">
        <div className="mx-auto max-w-lg space-y-3 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-xl font-extrabold tracking-tight text-foreground">
                Guia Comercial
              </h1>
              <div className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span className="text-[11px]">{cityLabel}</span>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground">
              GC
            </div>
          </div>
          <HomeSearchBar />
        </div>
      </header>

      <HomePromotionStories />

      <div className="mx-auto max-w-lg space-y-6">
        <HomeCategoryGrid />
        <HomePremiumHighlights />
        <HomeAdBanner />
        <HomeMonthlyOffers />
        <HomeTrendingBusinesses establishments={establishments} />
      </div>
    </div>
  );
}
