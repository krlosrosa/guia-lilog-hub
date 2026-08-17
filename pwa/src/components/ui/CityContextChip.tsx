import { cn } from '~/lib/utils';

interface CityContextChipProps {
  cityName: string;
  hostname?: string | null;
  className?: string;
}

export function CityContextChip({
  cityName,
  hostname,
  className,
}: CityContextChipProps) {
  return (
    <div
      className={cn(
        'inline-flex max-w-full items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-900',
        className,
      )}
      data-component="CityContextChip"
    >
      <span className="truncate">{cityName}</span>
      {hostname ? (
        <span className="truncate text-neutral-500">{hostname}</span>
      ) : null}
    </div>
  );
}
