export type ReplyKind =
  | 'RESULTS_LIST'
  | 'HAS_MORE'
  | 'NO_RESULTS'
  | 'RANK'
  | 'RANK_EMPTY'
  | 'RANK_PROXIMITY_UNAVAILABLE'
  | 'DETAIL_NOT_IN_LIST'
  | 'DETAIL_MISSING'
  | 'OUT_OF_SCOPE'
  | 'UNRESOLVED'
  | 'UNRESOLVED_EMPTY';

export type AssistantPhrasingOptions = {
  seed?: number;
};

export class AssistantPhrasingService {
  constructor(private readonly options: AssistantPhrasingOptions = {}) {}

  resultsIntro(input: { cityName: string; query: string; count: number }): string {
    const label = formatSearchLabel(input.query);
    const countPhrase =
      input.count === 1 ? 'esta opção' : 'estas opções';

    const variations = [
      `Olha, achei ${countPhrase} em ${input.cityName} pra ${label}:`,
      `Pra ${label} em ${input.cityName}, separei ${countPhrase}:`,
      `Encontrei ${input.count === 1 ? 'uma opção' : 'algumas opções'} em ${input.cityName} de ${label}:`,
    ];

    return this.pick('RESULTS_LIST', `${input.cityName}:${input.query}`, variations);
  }

  hasMoreHint(): string {
    const variations = [
      'Tem mais opções por aqui. Se quiser, é só pedir "tem algum outro?"',
      'Ainda tem mais lugares na lista. Quer ver? Me fala "tem algum outro?"',
      'Existem outras opções disponíveis. Posso mostrar se você pedir "tem algum outro?"',
    ];

    return this.pick('HAS_MORE', 'has-more', variations);
  }

  noResults(input: {
    cityName: string;
    query: string;
    categories: Array<{ name: string; count: number }>;
    profileUrl: string;
  }): string {
    const label = formatSearchLabel(input.query);
    const introVariations = [
      `Poxa, ainda não achei ${label} em ${input.cityName} agora.`,
      `Por enquanto não tenho ${label} em ${input.cityName}.`,
      `Ainda não encontrei ${label} em ${input.cityName}.`,
    ];

    let text = this.pick('NO_RESULTS', `${input.cityName}:${input.query}`, introVariations);

    if (input.categories.length > 0) {
      const chips = input.categories
        .map((category) => `${category.name} (${category.count})`)
        .join(', ');
      const categoryVariations = [
        `\n\nMas você pode explorar estas categorias na vitrine: ${chips}.\n${input.profileUrl}`,
        `\n\nQue tal dar uma olhada nestas categorias da vitrine? ${chips}.\n${input.profileUrl}`,
        `\n\nNa vitrine da cidade tem: ${chips}. Vale conferir!\n${input.profileUrl}`,
      ];
      text += this.pick('NO_RESULTS_CATEGORIES', chips, categoryVariations);
    } else {
      const emptyVariations = [
        `\n\nDá uma olhada na vitrine da cidade: ${input.profileUrl}`,
        `\n\nVocê pode explorar a vitrine por aqui: ${input.profileUrl}`,
      ];
      text += this.pick('NO_RESULTS_EMPTY', input.profileUrl, emptyVariations);
    }

    return text;
  }

  rankWinner(input: {
    winnerName: string;
    neighborhood: string | null;
    criterionLabel: string;
  }): string {
    const neighborhood = input.neighborhood ? ` (${input.neighborhood})` : '';
    const variations = [
      `Entre as opções que te mostrei, ${input.winnerName}${neighborhood} é ${input.criterionLabel}.`,
      `Pra mim, ${input.winnerName}${neighborhood} se destaca como ${input.criterionLabel} na lista.`,
      `Olhando a lista, ${input.winnerName}${neighborhood} é ${input.criterionLabel}.`,
    ];

    return this.pick('RANK', input.winnerName, variations);
  }

  rankCompareEmpty(cityName: string): string {
    const variations = [
      `Ainda não tenho opções na lista pra comparar em ${cityName}. Faz uma busca primeiro que eu te ajudo.`,
      `Preciso de uma lista antes de comparar em ${cityName}. Me diz o que você procura?`,
    ];

    return this.pick('RANK_EMPTY', cityName, variations);
  }

  rankProximityUnavailable(): string {
    const variations = [
      'Não consigo ordenar por distância porque não tenho sua localização nesta conversa. Posso comparar por avaliação ou te dizer quem está aberto agora.',
      'Pra saber quem fica mais perto, eu precisaria da sua localização — e ainda não tenho isso aqui. Quer que eu compare por avaliação ou por quem está aberto?',
    ];

    return this.pick('RANK_PROXIMITY_UNAVAILABLE', 'proximity', variations);
  }

  detailNotInList(cityName: string): string {
    const variations = [
      `Esse item não está na lista que te mostrei agora em ${cityName}. Quer que eu liste de novo ou faça outra busca?`,
      `Não reconheci esse número na lista atual de ${cityName}. Posso listar de novo ou buscar outra coisa pra você.`,
    ];

    return this.pick('DETAIL_NOT_IN_LIST', cityName, variations);
  }

  detailMissing(name: string): string {
    const variations = [
      `Não encontrei detalhes públicos atualizados de ${name}. Quer ver outra opção da lista?`,
      `Os detalhes de ${name} não estão disponíveis agora. Posso te mostrar outra opção?`,
    ];

    return this.pick('DETAIL_MISSING', name, variations);
  }

  outOfScope(cityName: string): string {
    const variations = [
      `Sou o guia comercial de ${cityName} e posso te ajudar a achar estabelecimentos da cidade. Me conta o que você procura — restaurante, salão, farmácia...`,
      `Aqui eu consigo te ajudar a encontrar lugares em ${cityName}. Me diz o que você precisa — tipo restaurante, salão ou farmácia.`,
    ];

    return this.pick('OUT_OF_SCOPE', cityName, variations);
  }

  unresolvedEmpty(cityName: string): string {
    const variations = [
      `Não captei direito. Me diz o que você procura em ${cityName} — por exemplo, restaurante ou salão.`,
      `Não entendi bem dessa vez. O que você tá procurando em ${cityName}? Pode ser restaurante, salão...`,
    ];

    return this.pick('UNRESOLVED_EMPTY', cityName, variations);
  }

  greetingWelcome(cityName: string, normalizedMessage?: string): string {
    if (normalizedMessage?.startsWith('boa tarde')) {
      return `Boa tarde! Sou o guia comercial de ${cityName}. Me conta o que você procura por aqui.`;
    }

    if (normalizedMessage?.startsWith('bom dia')) {
      return `Bom dia! Sou o guia comercial de ${cityName}. Me conta o que você procura por aqui.`;
    }

    if (normalizedMessage?.startsWith('boa noite')) {
      return `Boa noite! Sou o guia comercial de ${cityName}. Me conta o que você procura por aqui.`;
    }

    const variations = [
      `Oi! Tudo bem? Sou o guia comercial de ${cityName}. Me conta o que você tá procurando — padaria, restaurante, salão...`,
      `Olá! Prazer em falar com você. Posso te ajudar a achar lugares em ${cityName}. O que você precisa hoje?`,
      `Opa, tudo certo? Estou aqui pra te ajudar a encontrar estabelecimentos em ${cityName}. No que posso te ajudar?`,
    ];

    return this.pick('UNRESOLVED', `greeting:${cityName}`, variations);
  }

  gratitudeAck(cityName: string): string {
    const variations = [
      `Por nada! Se precisar de mais alguma coisa em ${cityName}, é só chamar.`,
      `De nada! Quando quiser achar outro lugar em ${cityName}, estou por aqui.`,
      `Imagina! Qualquer hora que quiser buscar algo em ${cityName}, me manda.`,
    ];

    return this.pick('GRATITUDE', cityName, variations);
  }

  unresolvedRelist(input: {
    previousQuery: string | null;
  }): string {
    const queryHint = input.previousQuery
      ? ` sobre ${formatSearchLabel(input.previousQuery)}`
      : '';
    const introVariations = [
      `Não captei bem${queryHint}. Estas são as opções que te mostrei:`,
      `Hmm, não entendi direito${queryHint}. Olha o que eu tinha separado:`,
    ];
    const outroVariations = [
      '\n\nPosso dizer qual tem melhor avaliação, detalhar um número ou buscar outra coisa — é só falar.',
      '\n\nSe quiser, me pergunta qual tem melhor avaliação, pede detalhes de um número ou manda outra busca.',
    ];

    const intro = this.pick('UNRESOLVED', queryHint || 'none', introVariations);
    const outro = this.pick('UNRESOLVED_OUTRO', queryHint || 'none', outroVariations);

    return `${intro}${outro}`;
  }

  private pick<T>(kind: ReplyKind | string, key: string, variations: T[]): T {
    const index = Math.abs(this.resolveSeed(`${kind}:${key}`)) % variations.length;
    return variations[index] ?? variations[0];
  }

  private resolveSeed(key: string): number {
    if (this.options.seed !== undefined) {
      return this.options.seed + simpleHash(key);
    }

    return simpleHash(key);
  }
}

function simpleHash(value: string): number {
  let hash = 0;

  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }

  return hash;
}

function formatSearchLabel(query: string): string {
  const normalized = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim();

  const pluralHints: Record<string, string> = {
    padoca: 'padocas',
    padaria: 'padarias',
    restaurante: 'restaurantes',
    pizzaria: 'pizzarias',
    barbearia: 'barbearias',
    salao: 'salões',
    farmacia: 'farmácias',
    mercado: 'mercados',
  };

  for (const [singular, plural] of Object.entries(pluralHints)) {
    if (normalized === singular || normalized.startsWith(`${singular} `)) {
      return plural;
    }
  }

  if (normalized.split(/\s+/u).length === 1) {
    return normalized;
  }

  return `lugares de ${query}`;
}
