import { CheckCircle2, MapPin, MapPinned, XCircle } from 'lucide-react';

import {
  AdminStatCard,
  AdminStatGrid,
} from '~/components/layouts/admin-stat-card';
import type { CityDto } from '~/features/cities/city.types';

type CityStatsProps = {
  cities: CityDto[];
  total: number;
  hasFilters?: boolean;
};

export function CityStats({ cities, total, hasFilters }: CityStatsProps) {
  const activeCount = cities.filter((city) => city.isActive).length;
  const inactiveCount = cities.filter((city) => !city.isActive).length;
  const stateCount = new Set(cities.map((city) => city.stateCode)).size;
  const isSinglePage = cities.length === total;
  const pageHint = isSinglePage ? undefined : 'nesta página';

  return (
    <AdminStatGrid
      filterNote={
        hasFilters ? 'Totais refletem os filtros aplicados.' : undefined
      }
    >
      <AdminStatCard
        label="Total"
        value={total}
        icon={<MapPin className="h-4 w-4" />}
      />
      <AdminStatCard
        label="Ativas"
        value={activeCount}
        variant="success"
        hint={pageHint}
        icon={<CheckCircle2 className="h-4 w-4" />}
      />
      <AdminStatCard
        label="Inativas"
        value={inactiveCount}
        hint={pageHint}
        icon={<XCircle className="h-4 w-4" />}
      />
      <AdminStatCard
        label="UFs"
        value={stateCount}
        className="col-span-2 lg:col-span-1"
        hint={pageHint}
        icon={<MapPinned className="h-4 w-4" />}
      />
    </AdminStatGrid>
  );
}
