import { Test } from '@nestjs/testing';

import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { MarketingImageGenJobEnqueuer } from '~/core/queue/marketing-image-gen-job.enqueuer';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';
import { ConfirmAndGenerateContentUseCase } from '~/modules/marketing/application/confirm-and-generate-content.use-case';
import { MarketingQuotaService } from '~/modules/marketing/application/services/marketing-quota.service';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingCampaignRepository } from '~/modules/marketing/domain/marketing-campaign-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import { MarketingPostVersionRepository } from '~/modules/marketing/domain/marketing-post-version-repository.port';
import { MARKETING_INVALID_AI_OUTPUT_REASON } from '~/modules/marketing/domain/marketing-reason-codes';

describe('ConfirmAndGenerateContentUseCase', () => {
  const userId = 'user-1';
  const franchiseeId = 'franchisee-1';
  const sessionId = 'session-1';
  const agentId = 'agent-1';
  const versionId = 'version-1';

  const validFeedOutput = {
    agent: 'POST_FEED',
    variations: [
      {
        caption: 'Legenda de teste',
        hashtags: ['#teste'],
        cta: 'Saiba mais',
        imagePrompt: 'Imagem promocional',
        aspectRatio: '1:1' as const,
      },
    ],
  };

  it('generates campaign and post with valid schema', async () => {
    const generate = vi.fn().mockResolvedValue(validFeedOutput);
    const createCampaign = vi.fn(async () => ({
      id: 'campaign-1',
      franchiseeId,
      agentId,
      agentVersionId: versionId,
      title: 'Legenda de teste',
      concept: null,
      status: 'GENERATED' as const,
      createdAt: new Date(),
    }));
    const createPost = vi.fn(async () => ({
      id: 'post-1',
      campaignId: 'campaign-1',
      franchiseeId,
      type: 'FEED' as const,
      payload: validFeedOutput,
      imageStatus: 'PENDING' as const,
      createdAt: new Date(),
    }));

    const moduleRef = await Test.createTestingModule({
      providers: [
        ConfirmAndGenerateContentUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            findByUserId: vi.fn(async () =>
              new Franchisee({
                id: franchiseeId,
                userId,
                name: 'Franqueado',
                phone: '11999999999',
                commissionRate: 10,
                isActive: true,
              }),
            ),
          },
        },
        {
          provide: MarketingOnboardingSessionRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: sessionId,
              franchiseeId,
              agentId,
              agentVersionId: versionId,
              campaignId: null,
              answers: [{ slot: 'objetivo', question: 'Q', value: 'Promo' }],
              pendingQuestion: null,
              directInstruction: null,
              status: 'READY' as const,
            })),
            update: vi.fn(),
          },
        },
        {
          provide: MarketingAgentRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: agentId,
              key: 'POST_FEED',
              displayName: 'Post Feed',
              description: 'desc',
              icon: 'image',
              sortOrder: 1,
              isActive: true,
              activeVersionId: versionId,
            })),
          },
        },
        {
          provide: MarketingAgentVersionRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: versionId,
              agentId,
              version: 1,
              instructions: 'Create posts',
              interviewPolicy: {
                requiredSlots: ['objetivo'],
                maxQuestions: 4,
                conductionInstructions: 'x',
              },
              outputSchema: { maxVariations: 3 },
              isActive: true,
            })),
          },
        },
        {
          provide: MarketingGlobalInstructionRepository,
          useValue: {
            findActive: vi.fn(async () => ({
              id: 'g1',
              version: 1,
              content: 'Global',
              isActive: true,
            })),
          },
        },
        {
          provide: MarketingBrandProfileRepository,
          useValue: {
            findByFranchiseeId: vi.fn(async () => ({
              id: 'p1',
              franchiseeId,
              palette: { colors: ['#111111'] },
              brandName: 'Marca',
            })),
          },
        },
        {
          provide: MarketingCampaignRepository,
          useValue: { create: createCampaign, findById: vi.fn() },
        },
        {
          provide: MarketingPostRepository,
          useValue: {
            create: createPost,
            listByCampaignId: vi.fn(async () => []),
          },
        },
        {
          provide: MarketingPostVersionRepository,
          useValue: { create: vi.fn() },
        },
        {
          provide: AiTextProviderPort,
          useValue: { generate, nextQuestion: vi.fn() },
        },
        {
          provide: MarketingQuotaService,
          useValue: {
            checkAndIncrement: vi.fn(async () => ({
              allowed: true,
              currentCount: 1,
            })),
          },
        },
        {
          provide: MarketingImageGenJobEnqueuer,
          useValue: { enqueue: vi.fn() },
        },
      ],
    }).compile();

    const useCase = moduleRef.get(ConfirmAndGenerateContentUseCase);
    const result = await useCase.execute({ userId, sessionId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.campaignId).toBe('campaign-1');
      expect(result.posts).toHaveLength(1);
    }
    expect(generate).toHaveBeenCalled();
    expect(createCampaign).toHaveBeenCalledOnce();
    expect(createPost).toHaveBeenCalledOnce();
  });

  it('returns invalid output reason after retries', async () => {
    const generate = vi.fn().mockResolvedValue({ invalid: true });

    const moduleRef = await Test.createTestingModule({
      providers: [
        ConfirmAndGenerateContentUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            findByUserId: vi.fn(async () =>
              new Franchisee({
                id: franchiseeId,
                userId,
                name: 'Franqueado',
                phone: '11999999999',
                commissionRate: 10,
                isActive: true,
              }),
            ),
          },
        },
        {
          provide: MarketingOnboardingSessionRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: sessionId,
              franchiseeId,
              agentId,
              agentVersionId: versionId,
              campaignId: null,
              answers: [],
              directInstruction: null,
              status: 'READY' as const,
            })),
          },
        },
        {
          provide: MarketingAgentRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: agentId,
              key: 'POST_FEED',
              displayName: 'Post Feed',
              description: 'desc',
              icon: 'image',
              sortOrder: 1,
              isActive: true,
              activeVersionId: versionId,
            })),
          },
        },
        {
          provide: MarketingAgentVersionRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: versionId,
              agentId,
              version: 1,
              instructions: 'x',
              interviewPolicy: {
                requiredSlots: ['objetivo'],
                maxQuestions: 4,
                conductionInstructions: 'x',
              },
              outputSchema: {},
              isActive: true,
            })),
          },
        },
        {
          provide: MarketingGlobalInstructionRepository,
          useValue: { findActive: vi.fn(async () => null) },
        },
        { provide: MarketingBrandProfileRepository, useValue: {} },
        { provide: MarketingCampaignRepository, useValue: {} },
        { provide: MarketingPostRepository, useValue: {} },
        { provide: MarketingPostVersionRepository, useValue: {} },
        {
          provide: AiTextProviderPort,
          useValue: { generate, nextQuestion: vi.fn() },
        },
        {
          provide: MarketingQuotaService,
          useValue: {
            checkAndIncrement: vi.fn(async () => ({
              allowed: true,
              currentCount: 1,
            })),
          },
        },
        {
          provide: MarketingImageGenJobEnqueuer,
          useValue: { enqueue: vi.fn() },
        },
      ],
    }).compile();

    const useCase = moduleRef.get(ConfirmAndGenerateContentUseCase);
    const result = await useCase.execute({ userId, sessionId });

    expect(result).toEqual({
      success: false,
      reason: MARKETING_INVALID_AI_OUTPUT_REASON,
    });
    expect(generate).toHaveBeenCalledTimes(3);
  });
});
