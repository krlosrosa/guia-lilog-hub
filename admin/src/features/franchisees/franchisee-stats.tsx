import { CheckCircle2, MapPin, Users, XCircle } from 'lucide-react';

import {
  AdminStatCard,
  AdminStatGrid,
} from '~/components/layouts/admin-stat-card';
import type { FranchiseeListItemDto } from '~/features/franchisees/franchisee.types';

type FranchiseeStatsProps = {
  franchisees: FranchiseeListItemDto[];
  total: number;
  hasFilters?: boolean;
};

export function FranchiseeStats({
  franchisees,
  total,
  hasFilters,
}: FranchiseeStatsProps) {
  const activeCount = franchisees.filter((item) => item.isActive).length;
  const inactiveCount = franchisees.filter((item) => !item.isActive).length;
  const citiesCovered = franchisees.reduce(
    (sum, item) => sum + item.cityCount,
    0,
  );
  const isSinglePage = franchisees.length === total;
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
        icon={<Users className="h-4 w-4" />}
      />
      <AdminStatCard
        label="Ativos"
        value={activeCount}
        variant="success"
        hint={pageHint}
        icon={<CheckCircle2 className="h-4 w-4" />}
      />
      <AdminStatCard
        label="Inativos"
        value={inactiveCount}
        hint={pageHint}
        icon={<XCircle className="h-4 w-4" />}
      />
      <AdminStatCard
        label="Cidades cobertas"
        value={citiesCovered}
        className="col-span-2 lg:col-span-1"
        hint={pageHint}
        icon={<MapPin className="h-4 w-4" />}
      />
    </AdminStatGrid>
  );
}
