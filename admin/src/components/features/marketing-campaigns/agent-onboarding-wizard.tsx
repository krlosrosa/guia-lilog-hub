'use client';

import { useMemo, useState } from 'react';

import { OnboardingProgressBar } from '~/components/features/marketing-campaigns/onboarding-progress-bar';
import { OnboardingQuestionCard } from '~/components/features/marketing-campaigns/onboarding-question-card';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import type {
  MarketingAgentDto,
  OnboardingQuestionDto,
} from '~/features/marketing-campaigns/marketing-campaigns.types';
import { resolveAgentIconEmoji } from '~/features/marketing-campaigns/marketing-campaigns.helpers';

type AgentOnboardingWizardProps = {
  agent: MarketingAgentDto;
  question: OnboardingQuestionDto;
  questionNumber: number;
  maxQuestions: number;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onAnswer: (value: string) => void;
};

export function AgentOnboardingWizard({
  agent,
  question,
  questionNumber,
  maxQuestions,
  headingRef,
  onAnswer,
}: AgentOnboardingWizardProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [otherValue, setOtherValue] = useState('');
  const [showOther, setShowOther] = useState(false);

  const icon = useMemo(
    () => resolveAgentIconEmoji(agent.key, agent.icon),
    [agent.icon, agent.key],
  );

  const handleContinueOther = () => {
    const trimmed = otherValue.trim();
    if (!trimmed) {
      return;
    }
    onAnswer(trimmed);
  };

  return (
    <div data-component="AgentOnboardingWizard" className="mx-auto w-full max-w-2xl">
      <div className="mb-6 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          <span aria-hidden="true">{icon}</span> {agent.displayName}
        </p>
      </div>

      <OnboardingProgressBar
        current={questionNumber}
        total={maxQuestions}
        slotLabel={question.slot}
        className="mb-8"
      />

      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl font-bold tracking-tight outline-none"
        id="question-heading"
      >
        {question.question}
      </h1>
      <p className="mt-2 mb-8 text-sm text-muted-foreground">
        Escolha a opção que mais se aproxima. A próxima pergunta será adaptada à sua resposta.
      </p>

      {showOther ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="onboarding-other">Sua resposta</Label>
            <Textarea
              id="onboarding-other"
              value={otherValue}
              onChange={(event) => setOtherValue(event.target.value)}
              placeholder="Descreva com suas palavras"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              className="min-h-[44px]"
              onClick={handleContinueOther}
              disabled={!otherValue.trim()}
            >
              Continuar
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => setShowOther(false)}
            >
              Voltar às opções
            </Button>
          </div>
        </div>
      ) : (
        <div
          className="space-y-3"
          role="radiogroup"
          aria-labelledby="question-heading"
        >
          {question.options.map((option) => (
            <OnboardingQuestionCard
              key={option}
              label={option}
              selected={selectedOption === option}
              onSelect={() => {
                setSelectedOption(option);
                onAnswer(option);
              }}
            />
          ))}

          {question.allowOther ? (
            <OnboardingQuestionCard
              label="Outro — escrever minha resposta"
              variant="other"
              selected={showOther}
              onSelect={() => {
                setShowOther(true);
                setSelectedOption('__other__');
              }}
            />
          ) : null}
        </div>
      )}

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Cidade, marca e paleta já entram automaticamente — não serão perguntados.
      </p>
    </div>
  );
}
