import { Injectable } from '@nestjs/common';

import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import {
  onboardingQuestionSchema,
  type FranchiseeContext,
  type InterviewPolicy,
  type OnboardingAnswer,
  type OnboardingQuestion,
} from '~/modules/marketing/domain/marketing.types';

@Injectable()
export class MarketingInterviewService {
  constructor(private readonly aiTextProvider: AiTextProviderPort) {}

  async nextQuestion(input: {
    systemPrompt: string;
    interviewPolicy: InterviewPolicy;
    answers: OnboardingAnswer[];
    knownContext: FranchiseeContext;
  }): Promise<OnboardingQuestion> {
    return this.aiTextProvider.generate({
      systemPrompt: this.buildInterviewSystemPrompt(input),
      briefing: input.answers.map((answer) => ({
        slot: answer.slot,
        question: answer.question,
        value: answer.value,
      })),
      directInstruction: JSON.stringify({ knownContext: input.knownContext }),
      outputSchema: onboardingQuestionSchema,
    });
  }

  private buildInterviewSystemPrompt(input: {
    systemPrompt: string;
    interviewPolicy: InterviewPolicy;
  }): string {
    return [
      input.systemPrompt,
      input.interviewPolicy.conductionInstructions,
      `Required slots: ${input.interviewPolicy.requiredSlots.join(', ')}`,
      `Max questions: ${input.interviewPolicy.maxQuestions}`,
      'Never ask about known context (city, brand, palette) or already answered slots.',
      'Respond in pt-BR with direct questions and 2-5 clickable options.',
    ].join('\n\n');
  }
}
