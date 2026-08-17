'use client';

import { useState } from 'react';

import { ShowcaseGrid } from '~/components/showcase/ShowcaseGrid';
import { ShowcaseHero } from '~/components/showcase/ShowcaseHero';
import type { ShowcaseLayout } from '~/components/showcase/LayoutSwitcher';
import { EmptyState } from '~/components/ui/EmptyState';
import type { PublicEstablishmentDto } from '~/lib/establishments';

interface ShowcasePageClientProps {
  cityName: string;
  establishments: PublicEstablishmentDto[];
}

export function ShowcasePageClient({
  cityName,
  establishments,
}: ShowcasePageClientProps) {
  const [layout, setLayout] = useState<ShowcaseLayout>('cards');

  if (establishments.length === 0) {
    return (
      <EmptyState
        title="Nenhum estabelecimento por aqui"
        description="Ainda não há comércios ativos e completos nesta cidade. Volte em breve!"
      />
    );
  }

  return (
    <div className="space-y-4">
      <ShowcaseHero
        cityName={cityName}
        totalEstablishments={establishments.length}
      />
      <ShowcaseGrid
        establishments={establishments}
        layout={layout}
        onLayoutChange={setLayout}
      />
    </div>
  );
}
