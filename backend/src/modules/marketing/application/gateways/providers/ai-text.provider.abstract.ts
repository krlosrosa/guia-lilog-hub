import type { z } from 'zod';

import type {
  FranchiseeContext,
  InterviewPolicy,
  OnboardingAnswer,
  OnboardingQuestion,
} from '~/modules/marketing/domain/marketing.types';

export abstract class AiTextProviderPort {
  abstract nextQuestion(input: {
    systemPrompt: string;
    interviewPolicy: InterviewPolicy;
    answers: OnboardingAnswer[];
    knownContext: FranchiseeContext;
  }): Promise<OnboardingQuestion>;

  abstract generate<TSchema extends z.ZodType>(input: {
    systemPrompt: string;
    briefing: OnboardingAnswer[];
    directInstruction: string | null;
    outputSchema: TSchema;
  }): Promise<z.infer<TSchema>>;
}
