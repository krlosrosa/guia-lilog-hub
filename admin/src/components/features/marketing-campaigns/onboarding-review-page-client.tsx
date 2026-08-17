'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import {
  confirmAndGenerateContent,
  patchOnboardingReview,
} from '~/actions/marketing-campaigns.actions';
import { OnboardingReviewPanel } from '~/components/features/marketing-campaigns/onboarding-review-panel';
import { Alert, AlertDescription } from '~/components/ui/alert';
import type {
  MarketingAgentDto,
  OnboardingReviewDto,
} from '~/features/marketing-campaigns/marketing-campaigns.types';
import { track } from '~/lib/analytics/track';

type OnboardingReviewPageClientProps = {
  agent: MarketingAgentDto;
  sessionId: string;
  review: OnboardingReviewDto;
};

export function OnboardingReviewPageClient({
  agent,
  sessionId,
  review,
}: OnboardingReviewPageClientProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isConfirming, startConfirmTransition] = useTransition();

  const handleConfirm = (input: {
    answers: OnboardingReviewDto['answers'];
    directInstruction: string | null;
  }) => {
    setError(null);
    startConfirmTransition(async () => {
      const patchResult = await patchOnboardingReview({
        sessionId,
        answers: input.answers,
        directInstruction: input.directInstruction,
      });

      if (!patchResult.ok) {
        setError(patchResult.error.message);
        return;
      }

      const generateResult = await confirmAndGenerateContent(sessionId);
      if (!generateResult.ok) {
        setError(generateResult.error.message);
        return;
      }

      track('franchisee_content_generated', { agent_key: agent.key });

      router.push(
        `/campanhas/agentes/${agent.key}/conteudo/${generateResult.data.campaignId}`,
      );
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6" data-testid="onboarding-review-page">
      <div>
        <Link
          href={`/campanhas/agentes/${agent.key}/onboarding?session=${sessionId}`}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          ← Voltar ao onboarding
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          Revise antes de gerar
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Confirme ou edite suas respostas. A geração só começa após confirmar.
        </p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <OnboardingReviewPanel
        sessionId={sessionId}
        answers={review.answers}
        directInstruction={review.directInstruction}
        onConfirm={handleConfirm}
        isConfirming={isConfirming}
      />
    </div>
  );
}
