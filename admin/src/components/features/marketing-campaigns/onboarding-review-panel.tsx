'use client';

import { useState, useTransition } from 'react';

import { patchOnboardingReview } from '~/actions/marketing-campaigns.actions';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import type { OnboardingAnswerDto } from '~/features/marketing-campaigns/marketing-campaigns.types';

type OnboardingReviewPanelProps = {
  sessionId: string;
  answers: OnboardingAnswerDto[];
  directInstruction: string | null;
  onConfirm: (input: {
    answers: OnboardingAnswerDto[];
    directInstruction: string | null;
  }) => void;
  isConfirming?: boolean;
};

export function OnboardingReviewPanel({
  sessionId,
  answers: initialAnswers,
  directInstruction: initialDirectInstruction,
  onConfirm,
  isConfirming = false,
}: OnboardingReviewPanelProps) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [directInstruction, setDirectInstruction] = useState(
    initialDirectInstruction ?? '',
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateAnswer = (index: number, value: string) => {
    setAnswers((current) =>
      current.map((answer, answerIndex) =>
        answerIndex === index ? { ...answer, value } : answer,
      ),
    );
  };

  const handleSave = () => {
    setError(null);
    startTransition(async () => {
      const result = await patchOnboardingReview({
        sessionId,
        answers,
        directInstruction: directInstruction.trim() || null,
      });

      if (!result.ok) {
        setError(result.error.message);
      }
    });
  };

  const handleConfirm = () => {
    onConfirm({
      answers,
      directInstruction: directInstruction.trim() || null,
    });
  };

  return (
    <div
      className="space-y-6"
      data-component="OnboardingReviewPanel"
      data-testid="onboarding-review-panel"
    >
      <div className="space-y-4">
        {answers.map((answer, index) => (
          <div key={`${answer.slot}-${index}`} className="space-y-2">
            <Label htmlFor={`review-answer-${index}`}>{answer.question}</Label>
            <Input
              id={`review-answer-${index}`}
              value={answer.value}
              onChange={(event) => updateAnswer(index, event.target.value)}
            />
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <Label htmlFor="direct-instruction">
          Instrução direta para a IA (opcional)
        </Label>
        <Textarea
          id="direct-instruction"
          value={directInstruction}
          onChange={(event) => setDirectInstruction(event.target.value)}
          placeholder="Ex.: Use tom descontraído e mencione delivery"
        />
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px]"
          onClick={handleSave}
          disabled={isPending || isConfirming}
        >
          Salvar alterações
        </Button>
        <Button
          type="button"
          className="min-h-[44px]"
          onClick={handleConfirm}
          disabled={isConfirming}
        >
          {isConfirming ? 'Gerando conteúdo…' : 'Confirmar e gerar'}
        </Button>
      </div>
    </div>
  );
}
