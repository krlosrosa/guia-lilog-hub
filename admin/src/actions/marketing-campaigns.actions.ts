'use server';

import { revalidatePath } from 'next/cache';
import { cache } from 'react';
import { notFound } from 'next/navigation';

import { mapMarketingReasonToMessage } from '~/features/marketing-campaigns/marketing-campaigns-error-messages';
import {
  MARKETING_CAMPAIGN_NOT_FOUND_REASON,
  MARKETING_OUT_OF_SCOPE_REASON,
  MARKETING_POST_NOT_FOUND_REASON,
  MARKETING_SESSION_NOT_FOUND_REASON,
} from '~/features/marketing-campaigns/marketing-reason-codes';
import type {
  AnswerOnboardingQuestionResult,
  BrandProfileDto,
  GenerateContentResult,
  ImageGenerationStatusDto,
  MarketingAgentDto,
  MarketingCampaignDetailDto,
  MarketingCampaignsListPageData,
  OnboardingAnswerDto,
  OnboardingReviewDto,
  PaginatedMarketingCampaigns,
  RefineContentResult,
  StartOnboardingSessionResult,
} from '~/features/marketing-campaigns/marketing-campaigns.types';
import {
  actionFailure,
  DomainActionError,
  type ActionResult,
  runAction,
} from '~/lib/action-result';
import {
  apiClient,
  apiMutateJson,
  apiRaw,
  readApiErrorPayload,
  type ApiErrorPayload,
} from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

const MARKETING_BASE = '/v1/franchisee/marketing';
const CAMPANHAS_PATH = '/campanhas';

function extractReason(payload: ApiErrorPayload): string | undefined {
  if (typeof payload.reason === 'string') {
    return payload.reason;
  }

  if (
    payload.message &&
    typeof payload.message === 'object' &&
    'reason' in payload.message &&
    typeof payload.message.reason === 'string'
  ) {
    return payload.message.reason;
  }

  return undefined;
}

function throwMarketingFailure(
  payload: ApiErrorPayload,
  status: number,
  fallbackMessage?: string,
): never {
  const reason = extractReason(payload);
  throw new DomainActionError(
    fallbackMessage ?? mapMarketingReasonToMessage(reason),
    { reason, statusCode: status },
  );
}

export const listMarketingAgents = cache(async (): Promise<MarketingAgentDto[]> => {
  await assertFranchisee();
  const response = await apiClient.get<{ agents: MarketingAgentDto[] }>(
    `${MARKETING_BASE}/agents`,
  );
  return response.agents;
});

export async function getMarketingAgentByKey(
  agentKey: string,
): Promise<MarketingAgentDto | null> {
  const agents = await listMarketingAgents();
  return agents.find((agent) => agent.key === agentKey) ?? null;
}

export async function getMarketingAgentByKeyOrNotFound(
  agentKey: string,
): Promise<MarketingAgentDto> {
  const agent = await getMarketingAgentByKey(agentKey);
  if (!agent) {
    notFound();
  }
  return agent;
}

export const getBrandProfile = cache(async (): Promise<BrandProfileDto | null> => {
  await assertFranchisee();
  const response = await apiClient.get<{ profile: BrandProfileDto | null }>(
    `${MARKETING_BASE}/brand-profile`,
  );
  return response.profile;
});

export async function saveBrandProfile(input: {
  colors: string[];
  brandName?: string | null;
}): Promise<ActionResult<BrandProfileDto>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{ profile: BrandProfileDto }>(
      `${MARKETING_BASE}/brand-profile`,
      'PUT',
      {
        colors: input.colors,
        brandName: input.brandName ?? null,
      },
    );

    if (!result.ok) {
      throwMarketingFailure(result.payload, result.status);
    }

    revalidatePath(`${CAMPANHAS_PATH}/perfil-marca`);
    return result.data.profile;
  });
}

export async function listMarketingCampaigns(
  params: { page?: number; limit?: number } = {},
): Promise<PaginatedMarketingCampaigns> {
  await assertFranchisee();

  const searchParams = new URLSearchParams();
  searchParams.set('page', String(params.page ?? 1));
  searchParams.set('limit', String(params.limit ?? 20));

  return apiClient.get<PaginatedMarketingCampaigns>(
    `${MARKETING_BASE}/campaigns?${searchParams.toString()}`,
  );
}

export async function prefetchMarketingCampaignsListPage(): Promise<MarketingCampaignsListPageData> {
  const [campaigns, agents] = await Promise.all([
    listMarketingCampaigns({ page: 1, limit: 20 }),
    listMarketingAgents(),
  ]);

  const agentsById = Object.fromEntries(agents.map((agent) => [agent.id, agent]));

  return { campaigns, agentsById };
}

export async function getMarketingCampaignById(
  campaignId: string,
): Promise<MarketingCampaignDetailDto | null> {
  await assertFranchisee();
  const response = await apiRaw(`${MARKETING_BASE}/campaigns/${campaignId}`);

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const payload = await readApiErrorPayload(response);
    throwMarketingFailure(payload, response.status);
  }

  const body = (await response.json()) as {
    campaign: MarketingCampaignDetailDto;
  };
  return body.campaign;
}

export async function getMarketingCampaignByIdOrNotFound(
  campaignId: string,
): Promise<MarketingCampaignDetailDto> {
  const campaign = await getMarketingCampaignById(campaignId);
  if (!campaign) {
    notFound();
  }
  return campaign;
}

export async function deleteMarketingCampaign(
  campaignId: string,
): Promise<ActionResult<void>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<void>(
      `${MARKETING_BASE}/campaigns/${campaignId}`,
      'DELETE',
    );

    if (!result.ok) {
      if (extractReason(result.payload) === MARKETING_CAMPAIGN_NOT_FOUND_REASON) {
        throw new DomainActionError(
          mapMarketingReasonToMessage(MARKETING_CAMPAIGN_NOT_FOUND_REASON),
          {
            reason: MARKETING_CAMPAIGN_NOT_FOUND_REASON,
            statusCode: result.status,
          },
        );
      }
      throwMarketingFailure(result.payload, result.status);
    }

    revalidatePath(CAMPANHAS_PATH);
    return undefined;
  });
}

export async function startOnboardingSession(
  agentKey: string,
): Promise<ActionResult<StartOnboardingSessionResult>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<StartOnboardingSessionResult>(
      `${MARKETING_BASE}/sessions`,
      'POST',
      { agentKey },
    );

    if (!result.ok) {
      throwMarketingFailure(result.payload, result.status);
    }

    return result.data;
  });
}

export async function answerOnboardingQuestion(input: {
  sessionId: string;
  answer: OnboardingAnswerDto;
}): Promise<ActionResult<AnswerOnboardingQuestionResult>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<AnswerOnboardingQuestionResult>(
      `${MARKETING_BASE}/sessions/${input.sessionId}/answers`,
      'POST',
      { answer: input.answer },
    );

    if (!result.ok) {
      throwMarketingFailure(result.payload, result.status);
    }

    return result.data;
  });
}

export async function getOnboardingReview(
  sessionId: string,
): Promise<OnboardingReviewDto> {
  await assertFranchisee();
  return apiClient.get<OnboardingReviewDto>(
    `${MARKETING_BASE}/sessions/${sessionId}/review`,
  );
}

export async function getOnboardingSession(
  sessionId: string,
): Promise<StartOnboardingSessionResult> {
  await assertFranchisee();
  return apiClient.get<StartOnboardingSessionResult>(
    `${MARKETING_BASE}/sessions/${sessionId}`,
  );
}

export async function patchOnboardingReview(input: {
  sessionId: string;
  answers?: OnboardingAnswerDto[];
  directInstruction?: string | null;
}): Promise<ActionResult<OnboardingReviewDto>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<OnboardingReviewDto>(
      `${MARKETING_BASE}/sessions/${input.sessionId}/review`,
      'PATCH',
      {
        answers: input.answers,
        directInstruction: input.directInstruction,
      },
    );

    if (!result.ok) {
      throwMarketingFailure(result.payload, result.status);
    }

    return result.data;
  });
}

export async function confirmAndGenerateContent(
  sessionId: string,
): Promise<ActionResult<GenerateContentResult>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<GenerateContentResult>(
      `${MARKETING_BASE}/sessions/${sessionId}/generate`,
      'POST',
    );

    if (!result.ok) {
      throwMarketingFailure(result.payload, result.status);
    }

    revalidatePath(CAMPANHAS_PATH);
    return result.data;
  });
}

export async function getPostImageGenerationStatus(
  postId: string,
): Promise<ImageGenerationStatusDto> {
  await assertFranchisee();
  return apiClient.get<ImageGenerationStatusDto>(
    `${MARKETING_BASE}/posts/${postId}/images/status`,
  );
}

export async function refinePostContent(input: {
  postId: string;
  instruction: string;
}): Promise<ActionResult<RefineContentResult>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<RefineContentResult>(
      `${MARKETING_BASE}/posts/${input.postId}/refine`,
      'POST',
      { instruction: input.instruction },
    );

    if (!result.ok) {
      const reason = extractReason(result.payload);
      if (reason === MARKETING_OUT_OF_SCOPE_REASON) {
        throw new DomainActionError(mapMarketingReasonToMessage(reason), {
          reason,
          statusCode: result.status,
        });
      }
      throwMarketingFailure(result.payload, result.status);
    }

    revalidatePath(CAMPANHAS_PATH);
    return result.data;
  });
}

export async function retryPostImageGeneration(
  postId: string,
): Promise<ActionResult<{ postId: string; imageStatus: 'PENDING' }>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{ postId: string; imageStatus: 'PENDING' }>(
      `${MARKETING_BASE}/posts/${postId}/images/retry`,
      'POST',
    );

    if (!result.ok) {
      throwMarketingFailure(result.payload, result.status);
    }

    revalidatePath(CAMPANHAS_PATH);
    return result.data;
  });
}

export async function deleteMarketingPost(
  postId: string,
): Promise<ActionResult<void>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<void>(
      `${MARKETING_BASE}/posts/${postId}`,
      'DELETE',
    );

    if (!result.ok) {
      if (extractReason(result.payload) === MARKETING_POST_NOT_FOUND_REASON) {
        throw new DomainActionError(
          mapMarketingReasonToMessage(MARKETING_POST_NOT_FOUND_REASON),
          {
            reason: MARKETING_POST_NOT_FOUND_REASON,
            statusCode: result.status,
          },
        );
      }
      throwMarketingFailure(result.payload, result.status);
    }

    revalidatePath(CAMPANHAS_PATH);
    return undefined;
  });
}

export async function resolveOnboardingSessionForAgent(input: {
  agentKey: string;
  sessionId?: string | null;
}): Promise<
  ActionResult<{
    sessionId: string;
    status: 'IN_PROGRESS' | 'READY';
    question: StartOnboardingSessionResult['question'];
  }>
> {
  if (input.sessionId) {
    try {
      const session = await getOnboardingSession(input.sessionId);
      return {
        ok: true,
        data: {
          sessionId: input.sessionId,
          status: session.status,
          question: session.question,
        },
      };
    } catch {
      return actionFailure(
        mapMarketingReasonToMessage(MARKETING_SESSION_NOT_FOUND_REASON),
        { reason: MARKETING_SESSION_NOT_FOUND_REASON },
      );
    }
  }

  const started = await startOnboardingSession(input.agentKey);
  if (!started.ok) {
    return started;
  }

  return {
    ok: true,
    data: {
      sessionId: started.data.sessionId,
      status: started.data.status,
      question: started.data.question,
    },
  };
}

export async function findCampaignPostById(
  postId: string,
): Promise<{
  campaign: MarketingCampaignDetailDto;
  post: MarketingCampaignDetailDto['posts'][number];
  agent: MarketingAgentDto | null;
} | null> {
  const [campaigns, agents] = await Promise.all([
    listMarketingCampaigns({ page: 1, limit: 50 }),
    listMarketingAgents(),
  ]);

  for (const item of campaigns.data) {
    const campaign = await getMarketingCampaignById(item.id);
    if (!campaign) {
      continue;
    }

    const post = campaign.posts.find((entry) => entry.id === postId);
    if (post) {
      const agent = agents.find((entry) => entry.id === campaign.agentId) ?? null;
      return { campaign, post, agent };
    }
  }

  return null;
}

export async function getCampaignRefinementPageData(postId: string) {
  const resolved = await findCampaignPostById(postId);
  if (!resolved) {
    notFound();
  }

  const agent =
    resolved.agent ?? (await getMarketingAgentByKeyOrNotFound('POST_FEED'));

  return {
    agent,
    post: resolved.post,
    campaignTitle: resolved.campaign.title,
    campaignId: resolved.campaign.id,
  };
}
