'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import {
  answerOnboardingQuestion,
  resolveOnboardingSessionForAgent,
} from '~/actions/marketing-campaigns.actions';
import { AgentOnboardingWizard } from '~/components/features/marketing-campaigns/agent-onboarding-wizard';
import { OnboardingQuestionLoading } from '~/components/features/marketing-campaigns/onboarding-question-loading';
import { Alert, AlertDescription } from '~/components/ui/alert';
import {
  buildWizardStorageKey,
} from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import type {
  MarketingAgentDto,
  OnboardingQuestionDto,
  WizardPersistedState,
} from '~/features/marketing-campaigns/marketing-campaigns.types';
import { track } from '~/lib/analytics/track';

type AgentOnboardingPageClientProps = {
  agent: MarketingAgentDto;
  sessionId: string | null;
  maxQuestions: number;
};

export function AgentOnboardingPageClient({
  agent,
  sessionId: initialSessionId,
  maxQuestions,
}: AgentOnboardingPageClientProps) {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const bootstrappedRef = useRef(false);
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId);
  const [question, setQuestion] = useState<OnboardingQuestionDto | null>(null);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (bootstrappedRef.current) {
      return;
    }

    let cancelled = false;

    async function bootstrap() {
      setBootstrapping(true);
      setError(null);

      const storageKey = buildWizardStorageKey(agent.key);
      const persistedRaw =
        typeof window !== 'undefined' ? sessionStorage.getItem(storageKey) : null;
      const persisted = persistedRaw
        ? (JSON.parse(persistedRaw) as WizardPersistedState)
        : null;

      const resolved = await resolveOnboardingSessionForAgent({
        agentKey: agent.key,
        sessionId: initialSessionId ?? persisted?.sessionId ?? null,
      });

      if (cancelled) {
        return;
      }

      if (!resolved.ok) {
        setError(resolved.error.message);
        setBootstrapping(false);
        return;
      }

      const nextSessionId = resolved.data.sessionId;
      setSessionId(nextSessionId);

      if (resolved.data.status === 'READY') {
        bootstrappedRef.current = true;
        router.replace(
          `/campanhas/agentes/${agent.key}/onboarding/revisao?session=${nextSessionId}`,
        );
        return;
      }

      const nextQuestion =
        resolved.data.question ??
        (persisted?.sessionId === nextSessionId ? persisted.question : null);

      if (!nextQuestion) {
        setError(
          'Não foi possível restaurar a pergunta atual. Volte ao catálogo e inicie novamente.',
        );
        setBootstrapping(false);
        return;
      }

      const nextQuestionNumber = persisted?.sessionId === nextSessionId
        ? (persisted.questionNumber ?? 1)
        : 1;

      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          sessionId: nextSessionId,
          agentKey: agent.key,
          question: nextQuestion,
          questionNumber: nextQuestionNumber,
          maxQuestions,
          status: 'IN_PROGRESS',
        } satisfies WizardPersistedState),
      );

      setQuestion(nextQuestion);
      setQuestionNumber(nextQuestionNumber);
      setBootstrapping(false);
      bootstrappedRef.current = true;

      const params = new URLSearchParams(window.location.search);
      if (params.get('session') !== nextSessionId) {
        params.set('session', nextSessionId);
        router.replace(`/campanhas/agentes/${agent.key}/onboarding?${params.toString()}`);
      }

      track('franchisee_onboarding_started', { agent_key: agent.key });
    }

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [agent.key, initialSessionId, maxQuestions, router]);

  useEffect(() => {
    if (question && headingRef.current) {
      headingRef.current.focus();
    }
  }, [question]);

  const persistWizardState = (state: WizardPersistedState) => {
    sessionStorage.setItem(buildWizardStorageKey(agent.key), JSON.stringify(state));
  };

  const handleAnswer = (value: string) => {
    if (!sessionId || !question) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await answerOnboardingQuestion({
        sessionId,
        answer: {
          slot: question.slot,
          question: question.question,
          value,
        },
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      track('franchisee_onboarding_question_answered', {
        agent_key: agent.key,
        slot: question.slot,
      });

      if (result.data.status === 'READY' || !result.data.question) {
        sessionStorage.removeItem(buildWizardStorageKey(agent.key));
        router.push(
          `/campanhas/agentes/${agent.key}/onboarding/revisao?session=${sessionId}`,
        );
        return;
      }

      const nextNumber = questionNumber + 1;
      setQuestionNumber(nextNumber);
      setQuestion(result.data.question);
      persistWizardState({
        sessionId,
        agentKey: agent.key,
        question: result.data.question,
        questionNumber: nextNumber,
        maxQuestions,
        status: 'IN_PROGRESS',
      });
    });
  };

  if (bootstrapping) {
    return <OnboardingQuestionLoading message="Iniciando onboarding…" />;
  }

  if (!question) {
    return error ? (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    ) : null;
  }

  return (
    <div data-testid="agent-onboarding-page">
      {error ? (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {isPending ? (
        <OnboardingQuestionLoading />
      ) : (
        <AgentOnboardingWizard
          agent={agent}
          question={question}
          questionNumber={questionNumber}
          maxQuestions={maxQuestions}
          headingRef={headingRef}
          onAnswer={handleAnswer}
        />
      )}
    </div>
  );
}
