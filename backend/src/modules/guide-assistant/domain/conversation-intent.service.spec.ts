import { ConversationIntentService } from '~/modules/guide-assistant/domain/conversation-intent.service';

describe('ConversationIntentService', () => {
  const service = new ConversationIntentService();

  it('classifies refine markers when previous query exists', () => {
    expect(
      service.classify({
        message: 'tem algum outro?',
        previousQuery: 'corte cabelo',
        hasSuggestions: true,
        candidateNames: ['Salão A'],
      }),
    ).toEqual({ kind: 'REFINE', query: 'corte cabelo' });
  });

  it('classifies new query for unrelated message', () => {
    expect(
      service.classify({
        message: 'quero almoçar',
        previousQuery: 'corte cabelo',
        hasSuggestions: true,
        candidateNames: ['Salão A'],
      }),
    ).toEqual({ kind: 'NEW_QUERY', query: 'quero almoçar' });
  });

  it('never refines without previous query', () => {
    expect(
      service.classify({
        message: 'tem algum outro?',
        previousQuery: null,
        hasSuggestions: false,
        candidateNames: [],
      }),
    ).toEqual({ kind: 'NEW_QUERY', query: 'tem algum outro?' });
  });

  it('classifies rank compare by rating when suggestions exist', () => {
    expect(
      service.classify({
        message: 'desses, qual o melhor avaliado?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A', 'Salão B'],
      }),
    ).toEqual({ kind: 'RANK_COMPARE', criterion: 'rating' });
  });

  it('classifies rank compare by proximity', () => {
    expect(
      service.classify({
        message: 'qual o mais perto?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A'],
      }),
    ).toEqual({ kind: 'RANK_COMPARE', criterion: 'proximity' });
  });

  it('classifies rank compare by open now', () => {
    expect(
      service.classify({
        message: 'qual está aberto agora?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A'],
      }),
    ).toEqual({ kind: 'RANK_COMPARE', criterion: 'openNow' });
  });

  it('classifies detail by position number', () => {
    expect(
      service.classify({
        message: 'me fala mais do número 2',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A', 'Salão B'],
      }),
    ).toEqual({ kind: 'DETAIL', reference: { kind: 'position', index: 2 } });
  });

  it('classifies detail by ordinal', () => {
    expect(
      service.classify({
        message: 'detalhe do segundo',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A', 'Salão B'],
      }),
    ).toEqual({ kind: 'DETAIL', reference: { kind: 'position', index: 2 } });
  });

  it('classifies detail by candidate name', () => {
    expect(
      service.classify({
        message: 'me fala mais do Salão Bella',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão Bella', 'Salão Corte'],
      }),
    ).toEqual({
      kind: 'DETAIL',
      reference: { kind: 'name', value: 'Salão Bella' },
    });
  });

  it('classifies me fale mais sobre with establishment name as detail', () => {
    expect(
      service.classify({
        message: 'me fale um pouco mais sobre essa padaria teste fix 2',
        previousQuery: 'restaurante',
        hasSuggestions: true,
        candidateNames: ['Padaria Teste Fix 2'],
      }),
    ).toEqual({
      kind: 'DETAIL',
      reference: { kind: 'name', value: 'Padaria Teste Fix 2' },
    });
  });

  it('classifies partial name with essa as detail', () => {
    expect(
      service.classify({
        message: 'falei mais sobre essa padaria teste fix',
        previousQuery: 'lista de padarias',
        hasSuggestions: true,
        candidateNames: ['Padaria Teste Fix 2'],
      }),
    ).toEqual({
      kind: 'DETAIL',
      reference: { kind: 'name', value: 'Padaria Teste Fix 2' },
    });
  });

  it('classifies out of scope questions', () => {
    expect(
      service.classify({
        message: 'qual a capital da França?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A'],
      }),
    ).toEqual({ kind: 'OUT_OF_SCOPE' });
  });

  it('classifies new topic mid conversation', () => {
    expect(
      service.classify({
        message: 'e uma pizzaria?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A'],
      }),
    ).toEqual({ kind: 'NEW_QUERY', query: 'pizzaria' });
  });

  it('classifies ambiguous follow-up as unresolved', () => {
    expect(
      service.classify({
        message: 'esse é bom?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A', 'Salão B'],
      }),
    ).toEqual({ kind: 'UNRESOLVED' });
  });

  it('classifies recommendation as rank compare by rating', () => {
    expect(
      service.classify({
        message: 'qual você recomenda?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A', 'Salão B'],
      }),
    ).toEqual({ kind: 'RANK_COMPARE', criterion: 'rating' });
  });

  it('classifies "desses qual é melhor" as rank compare by rating', () => {
    expect(
      service.classify({
        message: 'desses qual é melhor?',
        previousQuery: 'salão',
        hasSuggestions: true,
        candidateNames: ['Salão A', 'Salão B'],
      }),
    ).toEqual({ kind: 'RANK_COMPARE', criterion: 'rating' });
  });

  it('classifies "qual tem a melhor avaliação" as rank compare by rating', () => {
    expect(
      service.classify({
        message: 'qual tem a melhor avaliação?',
        previousQuery: 'padarias',
        hasSuggestions: true,
        candidateNames: ['Padaria A'],
      }),
    ).toEqual({ kind: 'RANK_COMPARE', criterion: 'rating' });
  });

  it('classifies greeting on first message as unresolved for llm handling', () => {
    expect(
      service.classify({
        message: 'Ola, tudo bem',
        previousQuery: null,
        hasSuggestions: false,
        candidateNames: [],
      }),
    ).toEqual({ kind: 'UNRESOLVED' });
  });

  it('extracts search term from conversational phrasing', () => {
    expect(
      service.classify({
        message: 'certo, e padoca tem?',
        previousQuery: null,
        hasSuggestions: false,
        candidateNames: [],
      }),
    ).toEqual({ kind: 'NEW_QUERY', query: 'padoca' });
  });

  it('classifies boa tarde as greeting even with previous query', () => {
    expect(
      service.classify({
        message: 'Boa tarde!',
        previousQuery: 'padoca',
        hasSuggestions: false,
        candidateNames: [],
      }),
    ).toEqual({ kind: 'UNRESOLVED' });
  });

  it('classifies obrigado as small talk even with previous query', () => {
    expect(
      service.classify({
        message: 'obrigado!',
        previousQuery: 'restaurante',
        hasSuggestions: true,
        candidateNames: ['Restaurante A'],
      }),
    ).toEqual({ kind: 'UNRESOLVED' });
  });

  it('classifies ta ok obrigado as small talk', () => {
    expect(
      service.classify({
        message: 'ta ok obrigado',
        previousQuery: 'restaurante',
        hasSuggestions: true,
        candidateNames: ['Restaurante A'],
      }),
    ).toEqual({ kind: 'UNRESOLVED' });
  });

  it('classifies prefixed follow-up with avalição typo as rank compare', () => {
    expect(
      service.classify({
        message: 'e qual tem melhor avalição',
        previousQuery: 'padarias',
        hasSuggestions: true,
        candidateNames: ['Padaria A'],
      }),
    ).toEqual({ kind: 'RANK_COMPARE', criterion: 'rating' });
  });
});
