export type MarketingAgentDto = {
  id: string;
  key: string;
  displayName: string;
  description: string;
  icon: string;
  sortOrder: number;
};

export type BrandPaletteDto = {
  colors: string[];
};

export type BrandProfileDto = {
  id: string;
  palette: BrandPaletteDto;
  brandName: string | null;
};

export type OnboardingQuestionDto = {
  slot: string;
  question: string;
  options: string[];
  allowOther: boolean;
  isLastQuestion: boolean;
};

export type OnboardingAnswerDto = {
  slot: string;
  question: string;
  value: string;
};

export type OnboardingSessionStatus = 'IN_PROGRESS' | 'READY' | 'CONFIRMED' | 'ABANDONED';

export type StartOnboardingSessionResult = {
  sessionId: string;
  status: 'IN_PROGRESS' | 'READY';
  question: OnboardingQuestionDto | null;
};

export type AnswerOnboardingQuestionResult = {
  status: 'IN_PROGRESS' | 'READY';
  question: OnboardingQuestionDto | null;
};

export type OnboardingReviewDto = {
  answers: OnboardingAnswerDto[];
  directInstruction: string | null;
  status: OnboardingSessionStatus;
};

export type GeneratedPostDto = {
  id: string;
  type: 'FEED' | 'STORIES' | 'REELS';
  payload: Record<string, unknown>;
  imageStatus: 'PENDING' | 'READY' | 'FAILED';
};

export type GenerateContentResult = {
  campaignId: string;
  title: string;
  concept: string | null;
  posts: GeneratedPostDto[];
};

export type PostImageDto = {
  url: string | null;
  aspectRatio: string;
  variationIndex: number;
};

export type ImageGenerationStatusDto = {
  imageStatus: 'PENDING' | 'READY' | 'FAILED';
  images: PostImageDto[];
};

export type RefineContentResult = {
  postId: string;
  version: number;
  payload: Record<string, unknown>;
  imageStatus: string;
  outOfScopeMessage?: string;
};

export type CampaignPostDetailDto = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  imageStatus: string;
  versions: Array<{ version: number; payload: Record<string, unknown> }>;
  images: PostImageDto[];
};

export type MarketingCampaignDetailDto = {
  id: string;
  title: string;
  concept: string | null;
  status: 'DRAFT' | 'GENERATED';
  agentId: string;
  agentVersionId: string;
  createdAt: string;
  posts: CampaignPostDetailDto[];
};

export type MarketingCampaignListItemDto = {
  id: string;
  franchiseeId: string;
  agentId: string;
  agentVersionId: string;
  title: string;
  concept: string | null;
  status: 'DRAFT' | 'GENERATED';
  createdAt: string;
};

export type PaginatedMarketingCampaigns = {
  data: MarketingCampaignListItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type TextVariation = {
  caption: string;
  hashtags: string[];
  cta: string;
  aspectRatio?: string;
};

export type MarketingCatalogPageData = {
  agents: MarketingAgentDto[];
};

export type MarketingCampaignsListPageData = {
  campaigns: PaginatedMarketingCampaigns;
  agentsById: Record<string, MarketingAgentDto>;
};

export type BrandProfilePageData = {
  profile: BrandProfileDto | null;
};

export type OnboardingWizardPageData = {
  agent: MarketingAgentDto;
  sessionId: string | null;
  initialQuestion: OnboardingQuestionDto | null;
  initialStatus: 'IN_PROGRESS' | 'READY' | null;
  maxQuestions: number;
};

export type OnboardingReviewPageData = {
  agent: MarketingAgentDto;
  sessionId: string;
  review: OnboardingReviewDto;
};

export type CampaignContentPageData = {
  agent: MarketingAgentDto;
  campaign: MarketingCampaignDetailDto;
  brandProfile: BrandProfileDto | null;
};

export type CampaignRefinementPageData = {
  agent: MarketingAgentDto;
  post: CampaignPostDetailDto;
  campaignTitle: string;
};

export type WizardPersistedState = {
  sessionId: string;
  agentKey: string;
  question: OnboardingQuestionDto | null;
  questionNumber: number;
  maxQuestions: number;
  status: 'IN_PROGRESS' | 'READY';
};
