import { ArrowRight, Building2 } from 'lucide-react';
import Link from 'next/link';

import { Button } from '~/components/ui/button';
import {
  OwnerJourneyHeader,
  OwnerStepPanel,
} from '~/features/establishment-owner/owner-step-layout';
import { cn } from '~/lib/utils';

type EstablishmentEmptyStateProps = {
  cityName: string;
  className?: string;
};

const onboardingSteps = [
  {
    title: 'Informe o nome',
    description: 'Crie o cadastro em segundos com o nome do negócio.',
  },
  {
    title: 'Complete por etapas',
    description: 'Identidade, fotos, endereço e contato — no seu ritmo.',
  },
  {
    title: 'Volte quando quiser',
    description: 'Cada etapa é salva automaticamente.',
  },
] as const;

export function EstablishmentEmptyState({
  cityName,
  className,
}: EstablishmentEmptyStateProps) {
  return (
    <div className={cn('dashboard-enter mx-auto max-w-2xl space-y-6', className)}>
      <OwnerJourneyHeader
        step={2}
        totalSteps={2}
        stepLabels={['Seu perfil', 'Primeiro negócio']}
        title="Cadastre seu primeiro estabelecimento"
        description={
          <>
            Você ainda não tem negócios em <strong>{cityName}</strong>. Comece
            só com o nome e complete o restante quando quiser.
          </>
        }
      />

      <OwnerStepPanel className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Building2 className="h-8 w-8" aria-hidden="true" />
        </div>
        <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">
          Em menos de um minuto você cria o cadastro e completa as demais
          informações depois.
        </p>
        <Button asChild size="lg" className="mt-6 min-h-[48px] rounded-xl px-6">
          <Link href="/estabelecimentos/novo">
            Cadastrar estabelecimento
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </OwnerStepPanel>

      <OwnerStepPanel>
        <h2 className="text-sm font-semibold text-foreground">Como funciona</h2>
        <ol className="mt-5 space-y-4">
          {onboardingSteps.map((step, index) => (
            <li key={step.title} className="flex gap-3 text-sm">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {index + 1}
              </span>
              <div className="text-left">
                <p className="font-medium text-foreground">{step.title}</p>
                <p className="mt-0.5 text-muted-foreground">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </OwnerStepPanel>
    </div>
  );
}
