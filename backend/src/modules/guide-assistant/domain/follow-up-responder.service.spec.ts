import type { SuggestedCandidate } from '~/modules/guide-assistant/domain/conversation-state';
import { FollowUpResponderService } from '~/modules/guide-assistant/domain/follow-up-responder.service';

describe('FollowUpResponderService', () => {
  const service = new FollowUpResponderService();

  const candidates: SuggestedCandidate[] = [
    {
      establishmentId: 'est-1',
      name: 'Salão A',
      neighborhood: 'Centro',
      slug: 'salao-a',
      signals: {
        similarity: 0.9,
        rating: 0.6,
        proximity: 0,
        openNow: 1,
        completeness: 0.8,
      },
    },
    {
      establishmentId: 'est-2',
      name: 'Salão B',
      neighborhood: 'Jardim',
      slug: 'salao-b',
      signals: {
        similarity: 0.85,
        rating: 0.9,
        proximity: 0,
        openNow: 0,
        completeness: 0.7,
      },
    },
  ];

  it('picks highest rating candidate', () => {
    const reply = service.composeRankCompare({
      criterion: 'rating',
      candidates,
      cityName: 'Huga',
    });

    expect(reply.suggestedEstablishmentIds).toEqual(['est-2']);
    expect(reply.text).toContain('Salão B');
  });

  it('refuses proximity ranking without origin signal', () => {
    const reply = service.composeRankCompare({
      criterion: 'proximity',
      candidates,
      cityName: 'Huga',
    });

    expect(reply.text).toContain('Não consigo ordenar por distância');
  });

  it('composes detail for referenced candidate', () => {
    const reply = service.composeDetail({
      reference: { kind: 'position', index: 2 },
      candidates,
      detail: {
        establishmentId: 'est-2',
        name: 'Salão B',
        neighborhood: 'Jardim',
        slug: 'salao-b',
        hoursSummary: 'Aberto agora',
        phone: '14999998888',
        whatsapp: null,
        profileUrl: 'https://huga.example.com',
      },
      cityName: 'Huga',
    });

    expect(reply.text).toContain('Salão B');
    expect(reply.text).toContain('14999998888');
  });

  it('handles missing candidate in list', () => {
    const reply = service.composeDetail({
      reference: { kind: 'position', index: 9 },
      candidates,
      detail: null,
      cityName: 'Huga',
    });

    expect(reply.text.toLowerCase()).toMatch(/não está na lista|não reconheci esse número/);
  });

  it('composes out of scope redirect', () => {
    const reply = service.composeOutOfScope('Huga');

    expect(reply.text).toContain('guia comercial');
    expect(reply.suggestedEstablishmentIds).toEqual([]);
  });

  it('re-lists candidates on unresolved fallback', () => {
    const reply = service.composeUnresolvedFallback({
      cityName: 'Bauru',
      previousQuery: 'pizzaria',
      candidates,
    });

    expect(reply.text).not.toContain('1. Salão A');
    expect(reply.text).not.toContain('2. Salão B');
    expect(reply.text).toMatch(/não captei|não entendi/i);
    expect(reply.suggestedEstablishmentIds).toEqual(['est-1', 'est-2']);
  });
});
