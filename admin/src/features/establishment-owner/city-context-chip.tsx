import { MapPin } from 'lucide-react';

import { cn } from '~/lib/utils';

type CityContextChipProps = {
  cityName: string;
  stateCode: string;
  className?: string;
};

export function CityContextChip({
  cityName,
  stateCode,
  className,
}: CityContextChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary ring-1 ring-primary/20',
        className,
      )}
    >
      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {cityName} · {stateCode}
      </span>
    </span>
  );
}
