import {
  buildCopyTextFromVariation,
  extractVariationsFromPayload,
  formatCampaignStatusLabel,
  resolveAgentIconEmoji,
} from '~/features/marketing-campaigns/marketing-campaigns.helpers';

describe('marketing-campaigns.helpers', () => {
  it('resolveAgentIconEmoji returns mapped emoji by key', () => {
    expect(resolveAgentIconEmoji('POST_FEED')).toBe('📱');
    expect(resolveAgentIconEmoji('UNKNOWN')).toBe('✨');
  });

  it('formatCampaignStatusLabel maps statuses', () => {
    expect(formatCampaignStatusLabel('GENERATED')).toBe('Concluída');
    expect(formatCampaignStatusLabel('DRAFT')).toBe('Rascunho');
  });

  it('extractVariationsFromPayload reads variations array', () => {
    const variations = extractVariationsFromPayload({
      variations: [
        {
          caption: 'Legenda',
          hashtags: ['#guia'],
          cta: 'Saiba mais',
          aspectRatio: '1:1',
        },
      ],
    });

    expect(variations).toHaveLength(1);
    expect(variations[0]?.caption).toBe('Legenda');
  });

  it('buildCopyTextFromVariation joins caption, cta and hashtags', () => {
    const text = buildCopyTextFromVariation({
      caption: 'Olá',
      cta: 'Clique',
      hashtags: ['#teste'],
    });

    expect(text).toContain('Olá');
    expect(text).toContain('Clique');
    expect(text).toContain('#teste');
  });
});
