import { CityContextChip } from '~/components/ui/CityContextChip';
import { cn } from '~/lib/utils';

interface PwaHeaderProps {
  cityName: string;
  hostname?: string | null;
  className?: string;
}

export function PwaHeader({ cityName, hostname, className }: PwaHeaderProps) {
  return (
    <header
      role="banner"
      aria-label="Cabeçalho do Guia Comercial"
      className={cn(
        'sticky top-0 z-20 shrink-0 border-b border-neutral-200 bg-primary-default text-primary-foreground',
        className,
      )}
      data-component="PwaHeader"
    >
      <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
            Guia Comercial
          </p>
          <h1 className="truncate text-base font-semibold">{cityName}</h1>
        </div>
        <CityContextChip
          cityName={cityName}
          hostname={hostname}
          className="border-neutral-700 bg-neutral-900/40 text-neutral-100 [&_span:last-child]:text-neutral-300"
        />
      </div>
    </header>
  );
}
