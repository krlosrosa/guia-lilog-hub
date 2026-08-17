import type { z } from 'zod';

import type { AgentOutputSchemaMeta } from '~/modules/marketing/domain/marketing.types';
import {
  feedOutputSchema,
  fullCampaignOutputSchema,
  reelsOutputSchema,
  storiesOutputSchema,
} from '~/modules/marketing/domain/marketing.types';

export function isMultiPieceAgent(
  outputSchema: AgentOutputSchemaMeta,
): boolean {
  return Array.isArray(outputSchema.pieces) && outputSchema.pieces.length > 0;
}

export function resolveAgentOutputZodSchema(
  agentKey: string,
  outputSchema: AgentOutputSchemaMeta,
): z.ZodType {
  if (isMultiPieceAgent(outputSchema)) {
    return fullCampaignOutputSchema;
  }

  switch (agentKey) {
    case 'STORIES':
      return storiesOutputSchema;
    case 'REELS':
      return reelsOutputSchema;
    default:
      return feedOutputSchema;
  }
}

export function resolvePostTypeForAgent(agentKey: string): 'FEED' | 'STORIES' | 'REELS' {
  switch (agentKey) {
    case 'STORIES':
      return 'STORIES';
    case 'REELS':
      return 'REELS';
    default:
      return 'FEED';
  }
}
