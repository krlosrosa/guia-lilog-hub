import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

type OwnerJourneyStepperProps = {
  currentStep: number;
  totalSteps: number;
  labels: string[];
  className?: string;
};

export function OwnerJourneyStepper({
  currentStep,
  totalSteps,
  labels,
  className,
}: OwnerJourneyStepperProps) {
  const progressPercent =
    totalSteps <= 1 ? 100 : ((currentStep - 1) / (totalSteps - 1)) * 100;

  return (
    <div className={cn('owner-journey-stepper-wrap space-y-3', className)}>
      <div
        className="owner-journey-progress-track"
        role="progressbar"
        aria-valuenow={currentStep}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-label={`Passo ${currentStep} de ${totalSteps}`}
      >
        <div
          className="owner-journey-progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <ol
        className="owner-journey-stepper flex gap-2"
        aria-label={`Passo ${currentStep} de ${totalSteps}`}
      >
        {Array.from({ length: totalSteps }, (_, index) => {
          const stepNumber = index + 1;
          const isComplete = stepNumber < currentStep;
          const isCurrent = stepNumber === currentStep;
          const label = labels[index] ?? `Passo ${stepNumber}`;

          return (
            <li
              key={label}
              className={cn(
                'owner-journey-step flex min-w-0 flex-1 flex-col gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors sm:px-4',
                isCurrent && 'owner-journey-step-current',
                isComplete && 'owner-journey-step-complete',
                !isCurrent && !isComplete && 'owner-journey-step-upcoming',
              )}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide">
                Passo {stepNumber}
              </span>
              <span className="truncate text-sm font-medium">{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type OwnerJourneyHeaderProps = {
  step?: number;
  totalSteps?: number;
  stepLabels?: string[];
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  className?: string;
};

export function OwnerJourneyHeader({
  step,
  totalSteps,
  stepLabels,
  eyebrow,
  title,
  description,
  className,
}: OwnerJourneyHeaderProps) {
  return (
    <header className={cn('owner-journey-header space-y-5', className)}>
      {step != null && totalSteps != null && stepLabels ? (
        <OwnerJourneyStepper
          currentStep={step}
          totalSteps={totalSteps}
          labels={stepLabels}
        />
      ) : null}

      <div className="space-y-2">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
    </header>
  );
}

type OwnerFormSectionProps = {
  title: string;
  description?: string;
  badge?: 'required' | 'optional' | 'recommended';
  children: ReactNode;
  className?: string;
};

const SECTION_BADGE_LABELS = {
  required: 'Obrigatório',
  optional: 'Opcional',
  recommended: 'Recomendado',
} as const;

export function OwnerFormSection({
  title,
  description,
  badge,
  children,
  className,
}: OwnerFormSectionProps) {
  return (
    <section className={cn('owner-form-section', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {badge ? (
          <span
            className={cn(
              'owner-section-badge shrink-0',
              badge === 'required' && 'owner-section-badge-required',
              badge === 'optional' && 'owner-section-badge-optional',
              badge === 'recommended' && 'owner-section-badge-recommended',
            )}
          >
            {SECTION_BADGE_LABELS[badge]}
          </span>
        ) : null}
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function OwnerFormActions({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'owner-form-actions flex flex-col-reverse gap-3 sm:flex-row sm:justify-end',
        className,
      )}
    >
      {children}
    </div>
  );
}

type OwnerStepPanelProps = {
  children: ReactNode;
  className?: string;
};

export function OwnerStepPanel({ children, className }: OwnerStepPanelProps) {
  return (
    <div
      className={cn(
        'owner-step-panel overflow-hidden rounded-2xl border border-border/80 bg-card',
        className,
      )}
    >
      <div className="p-6 sm:p-8">{children}</div>
    </div>
  );
}

export function OwnerFlowPanel({ children, className }: OwnerStepPanelProps) {
  return (
    <div className={cn('owner-flow-panel', className)}>
      {children}
    </div>
  );
}

export function OwnerFormDivider() {
  return <div className="owner-form-divider" role="presentation" aria-hidden="true" />;
}

type OwnerTabIntroProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  step?: number;
  totalSteps?: number;
};

export function OwnerTabIntro({
  icon: Icon,
  title,
  description,
  step,
  totalSteps,
}: OwnerTabIntroProps) {
  return (
    <div className="owner-tab-intro">
      <span className="owner-tab-intro-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5">
        {step != null && totalSteps != null ? (
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Etapa {step} de {totalSteps}
          </p>
        ) : null}
        <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          {title}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  );
}

export function OwnerInfoBanner({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm text-foreground',
        className,
      )}
    >
      {children}
    </div>
  );
}
