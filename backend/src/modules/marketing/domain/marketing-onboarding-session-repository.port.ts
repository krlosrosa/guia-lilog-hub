import type {
  OnboardingAnswer,
  OnboardingQuestion,
  OnboardingSessionStatus,
} from '~/modules/marketing/domain/marketing.types';

export type MarketingOnboardingSessionRecord = {
  id: string;
  franchiseeId: string;
  agentId: string;
  agentVersionId: string;
  campaignId: string | null;
  answers: OnboardingAnswer[];
  pendingQuestion: OnboardingQuestion | null;
  directInstruction: string | null;
  status: OnboardingSessionStatus;
};

export abstract class MarketingOnboardingSessionRepository {
  abstract findById(id: string): Promise<MarketingOnboardingSessionRecord | null>;

  abstract create(input: {
    franchiseeId: string;
    agentId: string;
    agentVersionId: string;
  }): Promise<MarketingOnboardingSessionRecord>;

  abstract update(
    id: string,
    input: Partial<
      Pick<
        MarketingOnboardingSessionRecord,
        'answers' | 'pendingQuestion' | 'directInstruction' | 'status' | 'campaignId'
      >
    >,
  ): Promise<MarketingOnboardingSessionRecord>;
}
