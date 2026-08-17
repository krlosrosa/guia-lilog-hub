import { cn } from '~/lib/utils';

interface CityNotFoundCardProps {
  hostname: string;
  className?: string;
}

export function CityNotFoundCard({
  hostname,
  className,
}: CityNotFoundCardProps) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border border-neutral-200 bg-surface-default px-6 py-10 text-center shadow-xs',
        className,
      )}
      data-component="CityNotFoundCard"
    >
      <h2 className="text-base font-semibold text-neutral-900">
        Cidade não encontrada
      </h2>
      <p className="mt-2 text-sm text-neutral-500">
        Não encontramos uma cidade para o endereço{' '}
        <span className="font-medium text-neutral-700">{hostname}</span>.
      </p>
    </div>
  );
}
