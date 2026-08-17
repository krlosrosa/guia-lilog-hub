'use client';

import { Loader2 } from 'lucide-react';

type OnboardingQuestionLoadingProps = {
  message?: string;
};

export function OnboardingQuestionLoading({
  message = 'Preparando a próxima pergunta…',
}: OnboardingQuestionLoadingProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-4 py-16 text-center"
      data-component="OnboardingQuestionLoading"
      aria-busy="true"
      aria-live="polite"
      data-testid="onboarding-question-loading"
    >
      <Loader2
        className="h-8 w-8 animate-spin text-muted-foreground motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
