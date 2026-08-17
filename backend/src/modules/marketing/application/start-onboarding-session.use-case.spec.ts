import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';

import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';
import {
  areRequiredSlotsFilled,
  shouldEndInterview,
} from '~/modules/marketing/application/helpers/onboarding-session.helpers';
import { MarketingInterviewService } from '~/modules/marketing/application/services/marketing-interview.service';
import { MarketingQuotaService } from '~/modules/marketing/application/services/marketing-quota.service';
import { StartOnboardingSessionUseCase } from '~/modules/marketing/application/start-onboarding-session.use-case';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import { MarketingQuotaRepository } from '~/modules/marketing/domain/marketing-quota-repository.port';
import {
  MARKETING_AGENT_NOT_FOUND_REASON,
  MARKETING_QUOTA_EXCEEDED_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';

describe('StartOnboardingSessionUseCase', () => {
  const userId = 'user-1';
  const franchiseeId = 'franchisee-1';
  const agentId = 'agent-1';
  const versionId = 'version-1';
  const sessionId = 'session-1';

  let useCase: StartOnboardingSessionUseCase;
  let nextQuestion: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    nextQuestion = vi.fn().mockResolvedValue({
      slot: 'objetivo',
      question: 'Qual o objetivo?',
      options: ['Promoção', 'Branding'],
      allowOther: true,
      isLastQuestion: false,
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        StartOnboardingSessionUseCase,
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
            listCitiesByFranchiseeId: vi.fn(async () => [
              {
                cityId: 'city-1',
                name: 'São Paulo',
                stateCode: 'SP',
                slug: 'sao-paulo',
                isActive: true,
              },
            ]),
          },
        },
        {
          provide: MarketingAgentRepository,
          useValue: {
            findByKey: vi.fn(async () => ({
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
            findActiveByAgentId: vi.fn(async () => ({
              id: versionId,
              agentId,
              version: 1,
              instructions: 'Create feed posts',
              interviewPolicy: {
                requiredSlots: ['objetivo', 'publico'],
                maxQuestions: 4,
                conductionInstructions: 'Ask one question at a time',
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
              id: 'global-1',
              version: 1,
              content: 'Global instructions',
              isActive: true,
            })),
          },
        },
        {
          provide: MarketingBrandProfileRepository,
          useValue: {
            findByFranchiseeId: vi.fn(async () => ({
              id: 'profile-1',
              franchiseeId,
              palette: { colors: ['#000000'] },
              brandName: 'Marca',
            })),
          },
        },
        {
          provide: MarketingOnboardingSessionRepository,
          useValue: {
            create: vi.fn(async () => ({
              id: sessionId,
              franchiseeId,
              agentId,
              agentVersionId: versionId,
              campaignId: null,
              answers: [],
              pendingQuestion: null,
              directInstruction: null,
              status: 'IN_PROGRESS' as const,
            })),
            update: vi.fn(),
          },
        },
        {
          provide: MarketingInterviewService,
          useValue: { nextQuestion },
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
      ],
    }).compile();

    useCase = moduleRef.get(StartOnboardingSessionUseCase);
  });

  it('starts session and returns first question', async () => {
    const result = await useCase.execute({
      userId,
      agentKey: 'POST_FEED',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.sessionId).toBe(sessionId);
      expect(result.status).toBe('IN_PROGRESS');
      expect(result.question?.slot).toBe('objetivo');
    }
    expect(nextQuestion).toHaveBeenCalledOnce();
  });

  it('returns franchisee not found', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        StartOnboardingSessionUseCase,
        {
          provide: FranchiseeRepository,
          useValue: { findByUserId: vi.fn(async () => null) },
        },
        { provide: MarketingAgentRepository, useValue: {} },
        { provide: MarketingAgentVersionRepository, useValue: {} },
        { provide: MarketingGlobalInstructionRepository, useValue: {} },
        { provide: MarketingBrandProfileRepository, useValue: {} },
        { provide: MarketingOnboardingSessionRepository, useValue: {} },
        { provide: MarketingInterviewService, useValue: {} },
        {
          provide: MarketingQuotaService,
          useValue: { checkAndIncrement: vi.fn() },
        },
      ],
    }).compile();

    const isolatedUseCase = moduleRef.get(StartOnboardingSessionUseCase);
    const result = await isolatedUseCase.execute({ userId, agentKey: 'POST_FEED' });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
  });

  it('blocks when quota exceeded', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        StartOnboardingSessionUseCase,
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
          provide: MarketingAgentRepository,
          useValue: {
            findByKey: vi.fn(async () => ({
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
            findActiveByAgentId: vi.fn(async () => ({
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
        { provide: MarketingGlobalInstructionRepository, useValue: {} },
        { provide: MarketingBrandProfileRepository, useValue: {} },
        { provide: MarketingOnboardingSessionRepository, useValue: {} },
        { provide: MarketingInterviewService, useValue: {} },
        {
          provide: MarketingQuotaService,
          useValue: {
            checkAndIncrement: vi.fn(async () => ({
              allowed: false,
              reason: MARKETING_QUOTA_EXCEEDED_REASON,
            })),
          },
        },
      ],
    }).compile();

    const isolatedUseCase = moduleRef.get(StartOnboardingSessionUseCase);
    const result = await isolatedUseCase.execute({ userId, agentKey: 'POST_FEED' });

    expect(result).toEqual({
      success: false,
      reason: MARKETING_QUOTA_EXCEEDED_REASON,
    });
  });

  it('returns agent not found for inactive agent', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        StartOnboardingSessionUseCase,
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
          provide: MarketingAgentRepository,
          useValue: { findByKey: vi.fn(async () => null) },
        },
        { provide: MarketingAgentVersionRepository, useValue: {} },
        { provide: MarketingGlobalInstructionRepository, useValue: {} },
        { provide: MarketingBrandProfileRepository, useValue: {} },
        { provide: MarketingOnboardingSessionRepository, useValue: {} },
        { provide: MarketingInterviewService, useValue: {} },
        {
          provide: MarketingQuotaService,
          useValue: {
            checkAndIncrement: vi.fn(async () => ({
              allowed: true,
              currentCount: 1,
            })),
          },
        },
      ],
    }).compile();

    const isolatedUseCase = moduleRef.get(StartOnboardingSessionUseCase);
    const result = await isolatedUseCase.execute({ userId, agentKey: 'MISSING' });

    expect(result).toEqual({
      success: false,
      reason: MARKETING_AGENT_NOT_FOUND_REASON,
    });
  });
});

describe('MarketingQuotaService', () => {
  it('blocks increment when limit exceeded', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        MarketingQuotaService,
        {
          provide: MarketingQuotaRepository,
          useValue: {
            getCurrentCount: vi.fn(async () => 200),
            increment: vi.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((_key: string, defaultValue: number) => defaultValue),
          },
        },
      ],
    }).compile();

    const service = moduleRef.get(MarketingQuotaService);
    const result = await service.checkAndIncrement('franchisee-1');

    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.reason).toBe(MARKETING_QUOTA_EXCEEDED_REASON);
    }
  });
});

describe('onboarding-session.helpers', () => {
  const policy = {
    requiredSlots: ['objetivo', 'publico'],
    maxQuestions: 3,
    conductionInstructions: 'Ask adaptively',
  };

  it('ends interview when required slots are filled', () => {
    const answers = [
      { slot: 'objetivo', question: 'Q1', value: 'Promoção' },
      { slot: 'publico', question: 'Q2', value: 'Jovens' },
    ];

    expect(areRequiredSlotsFilled(policy, answers)).toBe(true);
    expect(shouldEndInterview(policy, answers)).toBe(true);
  });

  it('ends interview when max questions reached', () => {
    const answers = [
      { slot: 'a', question: 'Q1', value: '1' },
      { slot: 'b', question: 'Q2', value: '2' },
      { slot: 'c', question: 'Q3', value: '3' },
    ];

    expect(shouldEndInterview(policy, answers)).toBe(true);
  });
});
