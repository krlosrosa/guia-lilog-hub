const REFINE_MARKERS = [
  'outro',
  'outros',
  'outra',
  'outras',
  'mais',
  'mais opcoes',
  'mais opções',
  'tem mais',
  'alguma outra',
  'algum outro',
  'tem algum outro',
  'tem alguma outra',
  'e outro',
  'e outra',
] as const;

const RANK_RATING_MARKERS = [
  'melhor avaliad',
  'maior nota',
  'melhor nota',
  'mais bem avaliad',
  'recomenda',
  'recomendacao',
  'recomendação',
  'indica',
  'indicaria',
  'escolhe',
  'escolheria',
  'ajuda a escolher',
  'qual voce prefere',
  'qual você prefere',
  'qual prefere',
] as const;

const RANK_PROXIMITY_MARKERS = ['mais perto', 'mais proximo', 'mais próximo'] as const;

const RANK_OPEN_NOW_MARKERS = [
  'aberto agora',
  'ta aberto',
  'tá aberto',
  'esta aberto',
  'está aberto',
  'aberto hoje',
] as const;

const OUT_OF_SCOPE_MARKERS = [
  'capital da',
  'capital do',
  'que horas',
  'previsao do tempo',
  'previsão do tempo',
  'quem ganhou',
  'quanto e ',
  'quanto é ',
  'como esta o tempo',
  'como está o tempo',
] as const;

const DETAIL_PREFIX_MARKERS = [
  'me fala mais',
  'fala mais',
  'detalhe',
  'telefone',
  'endereco',
  'endereço',
  'horario',
  'horário',
  'contato',
] as const;

const ORDINAL_TO_INDEX: Record<string, number> = {
  primeiro: 1,
  primeira: 1,
  segundo: 2,
  segunda: 2,
  terceiro: 3,
  terceira: 3,
  quarto: 4,
  quarta: 4,
  quinto: 5,
  quinta: 5,
};

const MAX_REFINE_MESSAGE_LENGTH = 80;
const MIN_NAME_MATCH_LENGTH = 4;

export type RankCriterion = 'rating' | 'proximity' | 'openNow';

export type ItemReference =
  | { kind: 'position'; index: number }
  | { kind: 'name'; value: string };

export type ConversationIntent =
  | { kind: 'NEW_QUERY'; query: string }
  | { kind: 'REFINE'; query: string }
  | { kind: 'RANK_COMPARE'; criterion: RankCriterion }
  | { kind: 'DETAIL'; reference: ItemReference }
  | { kind: 'OUT_OF_SCOPE' }
  | { kind: 'UNRESOLVED' };

export class ConversationIntentService {
  classify(input: ClassifyConversationIntentInput): ConversationIntent {
    const trimmed = input.message.trim();
    const normalized = prepareNormalizedMessage(trimmed);

    if (looksLikeGreetingOrSmallTalk(normalized)) {
      return { kind: 'UNRESOLVED' };
    }

    if (!input.previousQuery) {
      return { kind: 'NEW_QUERY', query: extractSearchQuery(trimmed) };
    }

    if (OUT_OF_SCOPE_MARKERS.some((marker) => normalized.includes(marker))) {
      return { kind: 'OUT_OF_SCOPE' };
    }

    if (input.hasSuggestions) {
      const rankCriterion = detectRankCriterion(normalized);
      if (rankCriterion) {
        return { kind: 'RANK_COMPARE', criterion: rankCriterion };
      }

      const detailReference = looksLikeDetailRequest(normalized)
        ? findCandidateReferenceInMessage(trimmed, input.candidateNames)
        : resolveDetailReference(normalized, input.candidateNames);
      if (detailReference) {
        return { kind: 'DETAIL', reference: detailReference };
      }

      if (looksLikeNewTopic(normalized) || looksLikeEmbeddedSearch(normalized)) {
        return {
          kind: 'NEW_QUERY',
          query: extractSearchQuery(stripFollowUpPrefix(trimmed)),
        };
      }

      if (looksAmbiguousFollowUp(normalized)) {
        return { kind: 'UNRESOLVED' };
      }
    }

    if (
      trimmed.length <= MAX_REFINE_MESSAGE_LENGTH &&
      REFINE_MARKERS.some((marker) => normalized.includes(marker))
    ) {
      return { kind: 'REFINE', query: input.previousQuery };
    }

    return {
      kind: 'NEW_QUERY',
      query: extractSearchQuery(stripFollowUpPrefix(trimmed)),
    };
  }
}

export type ClassifyConversationIntentInput = {
  message: string;
  previousQuery: string | null;
  hasSuggestions: boolean;
  candidateNames: string[];
};

export function isGreetingOrSmallTalk(message: string): boolean {
  return looksLikeGreetingOrSmallTalk(prepareNormalizedMessage(message.trim()));
}

export function isGratitudeOrAcknowledgment(message: string): boolean {
  return looksLikeGratitude(prepareNormalizedMessage(message.trim()));
}

export function looksLikeExplicitSearchQuery(message: string): boolean {
  const normalized = prepareNormalizedMessage(message.trim());

  if (
    looksLikeGreetingOrSmallTalk(normalized) ||
    looksLikeGratitude(normalized) ||
    looksLikeDetailRequest(normalized)
  ) {
    return false;
  }

  if (looksLikeSearchIntent(normalized)) {
    return true;
  }

  const words = normalized.split(/\s+/u).filter(Boolean);

  return words.length > 0 && words.length <= 4;
}

export function looksLikeDetailRequest(message: string): boolean {
  const normalized = prepareNormalizedMessage(message.trim());

  const detailHints = [
    'fale',
    'falei',
    'fala',
    'conta',
    'detalhe',
    'detalhes',
    'telefone',
    'horario',
    'horário',
    'endereco',
    'endereço',
    'contato',
    'sobre',
    'mais sobre',
    'informac',
    'aberto',
    'funciona',
    'como e',
    'como é',
  ];

  return detailHints.some((hint) => normalized.includes(hint));
}

export function findCandidateReferenceInMessage(
  message: string,
  candidateNames: string[],
): ItemReference | null {
  if (candidateNames.length === 0) {
    return null;
  }

  const normalized = prepareNormalizedMessage(message.trim());

  const positionMatch = normalized.match(
    /(?:numero|número|opcao|opção|item)\s*(\d+)/u,
  );
  if (positionMatch) {
    return { kind: 'position', index: Number.parseInt(positionMatch[1] ?? '', 10) };
  }

  for (const [ordinal, index] of Object.entries(ORDINAL_TO_INDEX)) {
    if (normalized.includes(` ${ordinal}`) || normalized.startsWith(ordinal)) {
      return { kind: 'position', index };
    }
  }

  const sortedNames = [...candidateNames].sort((a, b) => b.length - a.length);
  for (const name of sortedNames) {
    const normalizedName = normalizeMessage(name);
    if (messageReferencesName(normalized, normalizedName)) {
      return { kind: 'name', value: name };
    }
  }

  if (
    candidateNames.length === 1 &&
    /\b(essa|esse|esta|este|desse|deste|dessa|desta)\b/u.test(normalized)
  ) {
    return { kind: 'position', index: 1 };
  }

  return null;
}

export function extractSearchQuery(message: string): string {
  const trimmed = message.trim();
  const normalized = prepareNormalizedMessage(trimmed);

  if (!shouldExtractSearchTerm(normalized)) {
    return trimmed;
  }

  const extracted = stripConversationalWrapper(normalized);

  return extracted.length >= 2 ? extracted : trimmed;
}

function shouldExtractSearchTerm(normalized: string): boolean {
  if (
    /^(certo|ok|beleza|sim|entendi|ta|entao|legal|show)\b/u.test(normalized)
  ) {
    return true;
  }

  if (looksLikeAvailabilityQuestion(normalized)) {
    return true;
  }

  return (
    /^e (um|uma|uns|umas)\b/u.test(normalized) ||
    /^(um|uma|uns|umas)\b/u.test(normalized)
  );
}

function stripConversationalWrapper(normalized: string): string {
  let value = normalized;

  const conversationalPrefixes = [
    /^certo\s*,?\s*/u,
    /^ok\s*,?\s*/u,
    /^beleza\s*,?\s*/u,
    /^sim\s*,?\s*/u,
    /^entendi\s*,?\s*/u,
    /^ta\s*,?\s*/u,
    /^entao\s*,?\s*/u,
    /^legal\s*,?\s*/u,
    /^show\s*,?\s*/u,
  ];

  for (const pattern of conversationalPrefixes) {
    value = value.replace(pattern, '');
  }

  value = stripFollowUpPrefix(value);
  value = value.replace(/^(voce|você|vc)\s+tem\s+/u, '');
  value = value.replace(/^tem\s+(algum|alguma|o|a)\s+/u, '');
  value = value.replace(/^tem\s+/u, '');
  value = value.replace(/\s+tem\s*$/u, '');
  value = value.replace(/^(um|uma|uns|umas)\s+/u, '');
  value = value.replace(/\s*\?\s*$/u, '');

  return value.replace(/\s+/g, ' ').trim();
}

function looksLikeAvailabilityQuestion(normalized: string): boolean {
  return (
    looksLikeSearchIntent(normalized) &&
    (/\s+tem\s*$/u.test(normalized) || /^tem\s+/u.test(normalized))
  );
}

function detectRankCriterion(normalized: string): RankCriterion | null {
  if (
    RANK_RATING_MARKERS.some((marker) => normalized.includes(marker)) ||
    looksLikeRatingComparison(normalized)
  ) {
    return 'rating';
  }

  if (RANK_PROXIMITY_MARKERS.some((marker) => normalized.includes(marker))) {
    return 'proximity';
  }

  if (RANK_OPEN_NOW_MARKERS.some((marker) => normalized.includes(marker))) {
    return 'openNow';
  }

  return null;
}

function resolveDetailReference(
  normalized: string,
  candidateNames: string[],
): ItemReference | null {
  const hasDetailMarker = DETAIL_PREFIX_MARKERS.some((marker) =>
    normalized.includes(marker),
  );

  const positionMatch = normalized.match(
    /(?:numero|número|opcao|opção|item)\s*(\d+)/u,
  );
  if (positionMatch) {
    return { kind: 'position', index: Number.parseInt(positionMatch[1] ?? '', 10) };
  }

  for (const [ordinal, index] of Object.entries(ORDINAL_TO_INDEX)) {
    if (normalized.includes(` ${ordinal}`) || normalized.startsWith(ordinal)) {
      return { kind: 'position', index };
    }
  }

  if (hasDetailMarker || looksLikeDetailRequest(normalized)) {
    for (const name of candidateNames) {
      const normalizedName = normalizeMessage(name);
      if (messageReferencesName(normalized, normalizedName)) {
        return { kind: 'name', value: name };
      }
    }
  }

  if (
    (hasDetailMarker || looksLikeDetailRequest(normalized)) &&
    candidateNames.length === 1 &&
    /\b(essa|esse|esta|este|desse|deste|dessa|desta)\b/u.test(normalized)
  ) {
    return { kind: 'position', index: 1 };
  }

  if (hasDetailMarker) {
    const numberOnly = normalized.match(/\b(\d+)\b/u);
    if (numberOnly) {
      return { kind: 'position', index: Number.parseInt(numberOnly[1] ?? '', 10) };
    }
  }

  return null;
}

function looksLikeRatingComparison(normalized: string): boolean {
  if (normalized.includes('avali') && normalized.includes('melhor')) {
    return true;
  }

  if (normalized.includes('melhor') && normalized.includes('nota')) {
    return true;
  }

  if (/\bqual\b.*\bmelhor\b/u.test(normalized) || /\bmelhor\b.*\bavali/u.test(normalized)) {
    return true;
  }

  if (normalized.includes('melhor') && hasListReference(normalized)) {
    return true;
  }

  if (
    (normalized.startsWith('qual ') || normalized.startsWith('quais ')) &&
    hasListReference(normalized)
  ) {
    return true;
  }

  return (
    normalized.includes('qual o melhor') ||
    normalized.includes('qual e melhor') ||
    normalized.includes('qual tem a melhor') ||
    normalized.includes('qual tem melhor') ||
    normalized.includes('tem a melhor') ||
    normalized.includes('tem melhor aval')
  );
}

function hasListReference(normalized: string): boolean {
  return (
    normalized.includes('dess') ||
    normalized.includes('dest') ||
    normalized.includes('lista') ||
    normalized.includes('opcao') ||
    normalized.includes('opção') ||
    normalized.includes('mostr')
  );
}

function looksLikeNewTopic(normalized: string): boolean {
  return /^e (um|uma|uns|umas)\b/u.test(normalized);
}

function looksLikeEmbeddedSearch(normalized: string): boolean {
  if (!looksLikeSearchIntent(normalized)) {
    return false;
  }

  return (
    normalized.includes('certo') ||
    normalized.includes(' tem') ||
    normalized.startsWith('tem ') ||
    normalized.includes(' voce tem') ||
    normalized.includes(' você tem')
  );
}

function looksAmbiguousFollowUp(normalized: string): boolean {
  if (looksLikeRatingComparison(normalized) || detectRankCriterion(normalized)) {
    return false;
  }

  const questionLike =
    normalized.includes('?') ||
    normalized.includes(' qual ') ||
    normalized.startsWith('qual ') ||
    normalized.startsWith('quais ') ||
    normalized.startsWith('esse ') ||
    normalized.startsWith('essa ') ||
    normalized.startsWith('isso ') ||
    normalized.includes('voce recomenda') ||
    normalized.includes('você recomenda');

  return questionLike && normalized.length <= 120;
}

function prepareNormalizedMessage(message: string): string {
  return stripFollowUpPrefix(normalizeMessage(message));
}

function stripFollowUpPrefix(message: string): string {
  let value = message.trim();
  value = value.replace(/^(e|entao|então|ai|ah|mas|pois)\s*,?\s+/iu, '');
  return value.trim();
}

function looksLikeGreetingOrSmallTalk(normalized: string): boolean {
  if (normalized.length > 80) {
    return false;
  }

  const exactGreetings = new Set([
    'ola',
    'oi',
    'hey',
    'e ai',
    'salve',
    'opa',
    'bom dia',
    'boa tarde',
    'boa noite',
    'tudo bem',
    'td bem',
    'blz',
    'beleza',
    'como vai',
    'obrigado',
    'obrigada',
    'valeu',
    'brigado',
    'brigada',
    'thanks',
  ]);

  if (exactGreetings.has(normalized)) {
    return true;
  }

  const greetingPatterns = [
    /^ola\b/u,
    /^oi\b/u,
    /^hey\b/u,
    /^e ai\b/u,
    /^salve\b/u,
    /^opa\b/u,
    /^bom dia\b/u,
    /^boa tarde\b/u,
    /^boa noite\b/u,
    /^tudo bem/u,
    /\btudo bem\b/u,
    /^como vai/u,
    /^td bem/u,
    /^blz\b/u,
    /^beleza\b/u,
    /^fala\b/u,
    /^obrigad/u,
    /^muito obrigad/u,
    /^valeu\b/u,
    /^brigad/u,
    /^thanks\b/u,
    /^thank you\b/u,
    /^agrade/u,
  ];

  if (greetingPatterns.some((pattern) => pattern.test(normalized))) {
    return true;
  }

  if (looksLikeGratitude(normalized)) {
    return true;
  }

  const words = normalized.split(/\s+/u).filter(Boolean);
  if (words.length <= 2 && !looksLikeSearchIntent(normalized)) {
    return greetingPatterns.some((pattern) => pattern.test(normalized));
  }

  return false;
}

function looksLikeGratitude(normalized: string): boolean {
  if (normalized.length > 80) {
    return false;
  }

  const exactGratitude = new Set([
    'obrigado',
    'obrigada',
    'valeu',
    'brigado',
    'brigada',
    'thanks',
    'grato',
    'grata',
  ]);

  if (exactGratitude.has(normalized)) {
    return true;
  }

  const gratitudePatterns = [
    /^obrigad/u,
    /^muito obrigad/u,
    /^valeu\b/u,
    /^brigad/u,
    /^thanks\b/u,
    /^thank you\b/u,
    /^agrade/u,
    /\bobrigad/u,
    /\bvaleu\b/u,
    /\bvlw\b/u,
    /\bbrigad/u,
    /^ta ok/u,
    /^ok obrigad/u,
    /^beleza obrigad/u,
  ];

  return gratitudePatterns.some((pattern) => pattern.test(normalized));
}

function looksLikeSearchIntent(normalized: string): boolean {
  const searchMarkers = [
    'padaria',
    'padoca',
    'restaurante',
    'salao',
    'salão',
    'barbearia',
    'farmacia',
    'farmácia',
    'mercado',
    'loja',
    'hotel',
    'pizzaria',
    'lanchonete',
    'corte',
    'comida',
    'jantar',
    'almoco',
    'almoço',
  ];

  return searchMarkers.some((marker) => normalized.includes(marker));
}

function normalizeMessage(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function messageReferencesName(
  normalizedMessage: string,
  normalizedName: string,
): boolean {
  if (normalizedName.length < MIN_NAME_MATCH_LENGTH) {
    return false;
  }

  if (normalizedMessage.includes(normalizedName)) {
    return true;
  }

  const tokens = normalizedName.split(/\s+/u).filter((token) => token.length > 1);
  if (tokens.length < 2) {
    return normalizedMessage.includes(normalizedName);
  }

  const matched = tokens.filter((token) => normalizedMessage.includes(token));

  return matched.length >= Math.max(2, tokens.length - 1);
}
