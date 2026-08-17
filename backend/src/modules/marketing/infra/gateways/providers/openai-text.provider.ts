import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { z } from 'zod';

import { AiTextProviderPort } from '~/modules/marketing/application/gateways/providers/ai-text.provider.abstract';
import {
  onboardingQuestionSchema,
  type FranchiseeContext,
  type InterviewPolicy,
  type OnboardingAnswer,
  type OnboardingQuestion,
} from '~/modules/marketing/domain/marketing.types';
import { OpenAiProviderError, resolveOpenAiFailureReason } from '~/modules/marketing/infra/gateways/providers/openai-http.errors';

@Injectable()
export class OpenAiTextProvider extends AiTextProviderPort {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    super();
    this.client = new OpenAI({
      apiKey: this.configService.getOrThrow<string>('OPENAI_API_KEY'),
    });
    this.model = this.configService.get<string>(
      'OPENAI_TEXT_MODEL',
      'gpt-4.1-mini',
    );
  }

  async nextQuestion(input: {
    systemPrompt: string;
    interviewPolicy: InterviewPolicy;
    answers: OnboardingAnswer[];
    knownContext: FranchiseeContext;
  }): Promise<OnboardingQuestion> {
    try {
      const response = await this.client.chat.completions.parse({
        model: this.model,
        messages: [
          { role: 'system', content: this.buildInterviewSystemPrompt(input) },
          {
            role: 'user',
            content: JSON.stringify({
              answers: input.answers,
              knownContext: input.knownContext,
            }),
          },
        ],
        response_format: zodResponseFormat(
          onboardingQuestionSchema,
          'onboarding_question',
        ),
      });

      const parsed = response.choices[0]?.message.parsed;
      if (!parsed) {
        throw new OpenAiProviderError('OpenAI returned empty onboarding question');
      }

      return parsed;
    } catch (error) {
      if (error instanceof OpenAiProviderError) {
        throw error;
      }
      throw new OpenAiProviderError(
        'Failed to generate onboarding question',
        error,
        resolveOpenAiFailureReason(error),
      );
    }
  }

  async generate<TSchema extends z.ZodType>(input: {
    systemPrompt: string;
    briefing: OnboardingAnswer[];
    directInstruction: string | null;
    outputSchema: TSchema;
  }): Promise<z.infer<TSchema>> {
    try {
      const response = await this.client.chat.completions.parse({
        model: this.model,
        messages: [
          { role: 'system', content: input.systemPrompt },
          {
            role: 'user',
            content: JSON.stringify({
              briefing: input.briefing,
              directInstruction: input.directInstruction,
            }),
          },
        ],
        response_format: zodResponseFormat(input.outputSchema, 'marketing_output'),
      });

      const parsed = response.choices[0]?.message.parsed;
      if (!parsed) {
        throw new OpenAiProviderError('OpenAI returned empty structured output');
      }

      return parsed as z.infer<TSchema>;
    } catch (error) {
      if (error instanceof OpenAiProviderError) {
        throw error;
      }
      throw new OpenAiProviderError(
        'Failed to generate structured content',
        error,
        resolveOpenAiFailureReason(error),
      );
    }
  }

  private buildInterviewSystemPrompt(input: {
    systemPrompt: string;
    interviewPolicy: InterviewPolicy;
    answers: OnboardingAnswer[];
    knownContext: FranchiseeContext;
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
