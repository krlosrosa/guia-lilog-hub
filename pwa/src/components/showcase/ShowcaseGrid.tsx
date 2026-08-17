'use client';

import { LayoutSwitcher, type ShowcaseLayout } from '~/components/showcase/LayoutSwitcher';
import { PwaEstablishmentCard } from '~/components/ui/PwaEstablishmentCard';
import { PwaEstablishmentListItem } from '~/components/ui/PwaEstablishmentListItem';
import type { PublicEstablishmentDto } from '~/lib/establishments';

interface ShowcaseGridProps {
  establishments: PublicEstablishmentDto[];
  layout: ShowcaseLayout;
  onLayoutChange: (layout: ShowcaseLayout) => void;
}

export function ShowcaseGrid({
  establishments,
  layout,
  onLayoutChange,
}: ShowcaseGridProps) {
  return (
    <section className="space-y-4" data-component="ShowcaseGrid">
      <div className="flex items-center justify-end">
        <LayoutSwitcher layout={layout} onLayoutChange={onLayoutChange} />
      </div>

      {layout === 'cards' ? (
        <div className="grid grid-cols-1 gap-4">
          {establishments.map((establishment) => (
            <PwaEstablishmentCard
              key={establishment.id}
              establishment={establishment}
            />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs divide-y divide-neutral-200">
          {establishments.map((establishment) => (
            <PwaEstablishmentListItem
              key={establishment.id}
              establishment={establishment}
            />
          ))}
        </div>
      )}
    </section>
  );
}
