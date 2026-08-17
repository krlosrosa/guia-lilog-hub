'use client';

import { useTransition } from 'react';

import { Switch } from '~/components/ui/switch';
import { cn } from '~/lib/utils';

type CityActivationToggleProps = {
  itemName: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => Promise<void> | void;
  className?: string;
};

export function CityActivationToggle({
  itemName,
  checked,
  disabled = false,
  onCheckedChange,
  className,
}: CityActivationToggleProps) {
  const [pending, startTransition] = useTransition();

  function handleChange(nextChecked: boolean) {
    startTransition(async () => {
      await onCheckedChange(nextChecked);
    });
  }

  const label = checked
    ? `Desativar ${itemName} nesta cidade`
    : `Ativar ${itemName} nesta cidade`;

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Switch
        id={`activation-${itemName}`}
        checked={checked}
        disabled={disabled || pending}
        onCheckedChange={handleChange}
        aria-label={label}
        aria-checked={checked}
      />
      <span className="text-xs text-muted-foreground">
        {checked ? 'Ativo na cidade' : 'Inativo na cidade'}
      </span>
    </div>
  );
}
