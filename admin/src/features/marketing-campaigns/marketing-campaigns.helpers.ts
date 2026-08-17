import type {
  CampaignPostDetailDto,
  MarketingCampaignDetailDto,
  TextVariation,
} from '~/features/marketing-campaigns/marketing-campaigns.types';

const AGENT_ICON_EMOJI: Record<string, string> = {
  POST_FEED: '📱',
  STORIES: '📲',
  REELS: '🎬',
  CAMPANHA_COMPLETA: '📋',
  DATA_COMEMORATIVA: '📅',
  PROMOCAO: '🏷️',
  CAPTACAO_ESTABELECIMENTOS: '🤝',
};

export function resolveAgentIconEmoji(agentKey: string, icon?: string): string {
  if (icon && icon.length <= 4 && /\p{Emoji}/u.test(icon)) {
    return icon;
  }
  return AGENT_ICON_EMOJI[agentKey] ?? '✨';
}

export function formatCampaignStatusLabel(
  status: 'DRAFT' | 'GENERATED',
): string {
  return status === 'GENERATED' ? 'Concluída' : 'Rascunho';
}

export function formatPostTypeLabel(type: string): string {
  switch (type) {
    case 'FEED':
      return 'Feed';
    case 'STORIES':
      return 'Stories';
    case 'REELS':
      return 'Reels';
    default:
      return type;
  }
}

export function buildCopyTextFromVariation(variation: TextVariation): string {
  const hashtagLine = variation.hashtags.length
    ? variation.hashtags.join(' ')
    : '';
  return [variation.caption, variation.cta, hashtagLine]
    .filter(Boolean)
    .join('\n\n');
}

export function extractVariationsFromPayload(
  payload: Record<string, unknown>,
): TextVariation[] {
  const variations = payload.variations;
  if (!Array.isArray(variations)) {
    return [];
  }

  return variations
    .map((item): TextVariation | null => {
      if (!item || typeof item !== 'object') {
        return null;
      }
      const record = item as Record<string, unknown>;
      const caption = typeof record.caption === 'string' ? record.caption : '';
      const cta = typeof record.cta === 'string' ? record.cta : '';
      const hashtags = Array.isArray(record.hashtags)
        ? record.hashtags.filter((tag): tag is string => typeof tag === 'string')
        : [];
      const aspectRatio =
        typeof record.aspectRatio === 'string' ? record.aspectRatio : undefined;

      if (!caption && !cta && hashtags.length === 0) {
        return null;
      }

      return { caption, hashtags, cta, aspectRatio };
    })
    .filter((item): item is TextVariation => item !== null);
}

export function isFullCampaignPayload(
  payload: Record<string, unknown>,
): boolean {
  return typeof payload.concept === 'string' && Array.isArray(payload.pieces);
}

export function resolveAspectRatioClass(aspectRatio: string): string {
  switch (aspectRatio) {
    case '9:16':
      return 'aspect-[9/16]';
    case '4:5':
      return 'aspect-[4/5]';
    default:
      return 'aspect-square';
  }
}

export function findPrimaryPost(
  campaign: MarketingCampaignDetailDto,
): CampaignPostDetailDto | undefined {
  return campaign.posts[0];
}

export const WIZARD_STORAGE_KEY_PREFIX = 'gc-marketing-wizard:';

export function buildWizardStorageKey(agentKey: string): string {
  return `${WIZARD_STORAGE_KEY_PREFIX}${agentKey}`;
}

export const IMAGE_RETRY_INSTRUCTION =
  'Regenerar apenas as imagens, mantendo caption, hashtags e CTA exatamente iguais.';
