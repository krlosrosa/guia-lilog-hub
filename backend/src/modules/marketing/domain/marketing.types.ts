import { z } from 'zod';

export const onboardingQuestionSchema = z.object({
  slot: z.string(),
  question: z.string(),
  options: z.array(z.string()).min(2).max(5),
  allowOther: z.boolean(),
  isLastQuestion: z.boolean(),
});

export type OnboardingQuestion = z.infer<typeof onboardingQuestionSchema>;

export const onboardingAnswerSchema = z.object({
  slot: z.string(),
  question: z.string(),
  value: z.string(),
});

export type OnboardingAnswer = z.infer<typeof onboardingAnswerSchema>;

export const interviewPolicySchema = z.object({
  requiredSlots: z.array(z.string()),
  maxQuestions: z.number().int().min(1).max(10),
  conductionInstructions: z.string(),
});

export type InterviewPolicy = z.infer<typeof interviewPolicySchema>;

export const brandPaletteSchema = z.object({
  colors: z.array(z.string()),
});

export type BrandPalette = z.infer<typeof brandPaletteSchema>;

export const franchiseeContextSchema = z.object({
  cityNames: z.array(z.string()),
  brandName: z.string().nullable(),
  palette: brandPaletteSchema.nullable(),
});

export type FranchiseeContext = z.infer<typeof franchiseeContextSchema>;

export const baseVariationSchema = z.object({
  caption: z.string(),
  hashtags: z.array(z.string()),
  cta: z.string(),
  imagePrompt: z.string(),
  aspectRatio: z.enum(['1:1', '4:5', '9:16']),
});

export const feedOutputSchema = z.object({
  agent: z.string(),
  variations: z.array(baseVariationSchema).min(1),
});

export const reelsSceneSchema = z.object({
  order: z.number().int(),
  durationSeconds: z.number().int(),
  onScreenText: z.string(),
  direction: z.string(),
});

export const reelsOutputSchema = z.object({
  agent: z.string(),
  variations: z
    .array(
      baseVariationSchema.extend({
        scenes: z.array(reelsSceneSchema).min(1),
      }),
    )
    .min(1),
});

export const storiesSlideSchema = z.object({
  order: z.number().int(),
  onScreenText: z.string(),
  imagePrompt: z.string(),
});

export const storiesOutputSchema = z.object({
  agent: z.string(),
  variations: z
    .array(
      z.object({
        slides: z.array(storiesSlideSchema).min(2).max(3),
        caption: z.string(),
        hashtags: z.array(z.string()),
        cta: z.string(),
        aspectRatio: z.literal('9:16'),
      }),
    )
    .min(1),
});

export const campaignPieceOutputSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('FEED'),
    variations: z.array(baseVariationSchema).min(1),
  }),
  z.object({
    type: z.literal('STORIES'),
    variations: z
      .array(
        z.object({
          slides: z.array(storiesSlideSchema).min(2).max(3),
          caption: z.string(),
          hashtags: z.array(z.string()),
          cta: z.string(),
          aspectRatio: z.literal('9:16'),
        }),
      )
      .min(1),
  }),
  z.object({
    type: z.literal('REELS'),
    variations: z
      .array(
        baseVariationSchema.extend({
          scenes: z.array(reelsSceneSchema).min(1),
        }),
      )
      .min(1),
  }),
]);

export const fullCampaignOutputSchema = z.object({
  agent: z.string(),
  concept: z.string(),
  pieces: z.array(campaignPieceOutputSchema).min(1),
});

export type FullCampaignOutput = z.infer<typeof fullCampaignOutputSchema>;

export type OnboardingSessionStatus =
  | 'IN_PROGRESS'
  | 'READY'
  | 'CONFIRMED'
  | 'ABANDONED';

export type MarketingPostType = 'FEED' | 'STORIES' | 'REELS';

export type MarketingImageStatus = 'PENDING' | 'READY' | 'FAILED';

export type AgentOutputSchemaMeta = {
  baseFields?: string[];
  maxVariations?: number;
  aspectRatios?: string[];
  aspectRatio?: string;
  slides?: { min: number; max: number };
  scenes?: boolean;
  pieces?: MarketingPostType[];
  commemorativeDate?: boolean;
  urgency?: boolean;
  b2b?: boolean;
};
