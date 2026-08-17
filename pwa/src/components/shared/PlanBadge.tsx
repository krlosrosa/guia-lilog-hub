import { cn } from '~/lib/utils';
import type { BusinessPlan } from '~/lib/home-mock-data';

interface PlanBadgeProps {
  plan: Exclude<BusinessPlan, 'free'>;
  size?: 'sm' | 'md';
  className?: string;
}

const planStyles: Record<
  Exclude<BusinessPlan, 'free'>,
  { label: string; className: string }
> = {
  premium: {
    label: 'Premium',
    className: 'bg-primary/10 text-primary',
  },
  gold: {
    label: 'Gold',
    className: 'bg-gold/15 text-gold',
  },
  silver: {
    label: 'Silver',
    className: 'bg-silver/15 text-silver',
  },
};

export function PlanBadge({ plan, size = 'md', className }: PlanBadgeProps) {
  const style = planStyles[plan];

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full font-bold uppercase tracking-wide',
        size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]',
        style.className,
        className,
      )}
    >
      {style.label}
    </span>
  );
}
