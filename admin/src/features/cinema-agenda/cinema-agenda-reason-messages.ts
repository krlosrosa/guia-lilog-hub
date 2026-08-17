export const CINEMA_CITY_SCOPE_FORBIDDEN_REASON =
  'CINEMA_CITY_SCOPE_FORBIDDEN' as const;
export const CINEMA_NOT_FOUND_REASON = 'CINEMA_NOT_FOUND' as const;
export const CINEMA_ALREADY_EXISTS_REASON = 'CINEMA_ALREADY_EXISTS' as const;
export const CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON =
  'CINEMA_ESTABLISHMENT_NOT_IN_CITY' as const;
export const CINEMA_AGENDA_NOT_FOUND_REASON =
  'CINEMA_AGENDA_NOT_FOUND' as const;
export const CINEMA_AGENDA_WEEK_INVALID_REASON =
  'CINEMA_AGENDA_WEEK_INVALID' as const;
export const CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON =
  'CINEMA_COLLECTION_QUOTA_EXCEEDED' as const;
export const CINEMA_COLLECTION_URL_INVALID_REASON =
  'CINEMA_COLLECTION_URL_INVALID' as const;
export const CINEMA_PROGRAMMING_URL_INVALID_REASON =
  'CINEMA_PROGRAMMING_URL_INVALID' as const;
export const CINEMA_COLLECTION_URL_UNREACHABLE_REASON =
  'CINEMA_COLLECTION_URL_UNREACHABLE' as const;
export const CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON =
  'CINEMA_COLLECTION_CONTENT_UNRECOGNIZED' as const;
export const CINEMA_COLLECTION_NO_SESSIONS_REASON =
  'CINEMA_COLLECTION_NO_SESSIONS' as const;
export const CINEMA_COLLECTION_AI_UNAVAILABLE_REASON =
  'CINEMA_COLLECTION_AI_UNAVAILABLE' as const;
export const CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON =
  'CINEMA_COLLECTION_NOT_A_PROGRAMMING' as const;
export const CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON =
  'CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND' as const;
export const CINEMA_TEMPLATE_NOT_PROPOSED_REASON =
  'CINEMA_TEMPLATE_NOT_PROPOSED' as const;

const CITY_SCOPE_FORBIDDEN_MESSAGE =
  'Você não tem permissão para gerenciar a agenda de cinema desta cidade.';
const CINEMA_NOT_FOUND_MESSAGE = 'Cinema não encontrado.';
const CINEMA_ALREADY_EXISTS_MESSAGE =
  'Já existe um cinema com este nome nesta cidade.';
const ESTABLISHMENT_NOT_IN_CITY_MESSAGE =
  'O estabelecimento selecionado não pertence à cidade ativa.';
const AGENDA_NOT_FOUND_MESSAGE = 'Agenda não encontrada para esta semana.';
const WEEK_INVALID_MESSAGE =
  'A semana informada é inválida — selecione uma segunda-feira.';
const QUOTA_EXCEEDED_MESSAGE =
  'A cota mensal de coletas foi atingida. O cadastro manual continua disponível.';
const URL_INVALID_MESSAGE = 'Informe uma URL válida (http ou https).';
const PROGRAMMING_URL_INVALID_MESSAGE =
  'Informe o link de programação do AdoroCinema (adorocinema.com/programacao/cinema-XXXX).';
const URL_UNREACHABLE_MESSAGE =
  'Não foi possível acessar a página de programação.';
const CONTENT_UNRECOGNIZED_MESSAGE =
  'A página não parece conter uma programação de cinema reconhecível.';
const NO_SESSIONS_MESSAGE =
  'Nenhuma sessão foi encontrada na programação desta semana.';
const AI_UNAVAILABLE_MESSAGE =
  'A extração assistida está indisponível no momento. Tente novamente mais tarde.';
const NOT_A_PROGRAMMING_MESSAGE =
  'Este link não parece ser uma página de programação semanal. Você pode cadastrar a agenda manualmente.';
const TEMPLATE_PROPOSAL_NOT_FOUND_MESSAGE =
  'Nenhum padrão candidato pendente foi encontrado para este cinema.';
const TEMPLATE_NOT_PROPOSED_MESSAGE =
  'O padrão informado não corresponde ao candidato pendente.';

export const CINEMA_AGENDA_EMPTY_REASON = 'CINEMA_AGENDA_EMPTY' as const;
export const CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON =
  'CINEMA_AGENDA_REPLACE_NOT_CONFIRMED' as const;
export const CINEMA_SESSION_OUT_OF_WEEK_REASON =
  'CINEMA_SESSION_OUT_OF_WEEK' as const;
export const CINEMA_COLLECTION_RUN_NOT_FOUND_REASON =
  'CINEMA_COLLECTION_RUN_NOT_FOUND' as const;

const AGENDA_EMPTY_MESSAGE =
  'A agenda precisa ter ao menos um filme com sessões.';
const REPLACE_NOT_CONFIRMED_MESSAGE =
  'Esta semana já possui edições manuais. Confirme a substituição para continuar.';
const SESSION_OUT_OF_WEEK_MESSAGE =
  'Uma ou mais sessões estão fora da semana selecionada (segunda a domingo).';
const COLLECTION_RUN_NOT_FOUND_MESSAGE = 'Coleta não encontrada.';

export function mapCinemaCollectionFailureToMessage(
  reason: string | null | undefined,
): string {
  switch (reason) {
    case CINEMA_COLLECTION_URL_UNREACHABLE_REASON:
      return URL_UNREACHABLE_MESSAGE;
    case CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON:
      return CONTENT_UNRECOGNIZED_MESSAGE;
    case CINEMA_COLLECTION_NO_SESSIONS_REASON:
      return NO_SESSIONS_MESSAGE;
    case CINEMA_COLLECTION_AI_UNAVAILABLE_REASON:
      return AI_UNAVAILABLE_MESSAGE;
    case CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON:
      return NOT_A_PROGRAMMING_MESSAGE;
    default:
      return 'Não foi possível concluir a operação. Tente novamente.';
  }
}

export function mapCinemaAgendaReasonToMessage(
  reason: string | undefined,
): string {
  switch (reason) {
    case CINEMA_CITY_SCOPE_FORBIDDEN_REASON:
      return CITY_SCOPE_FORBIDDEN_MESSAGE;
    case CINEMA_NOT_FOUND_REASON:
      return CINEMA_NOT_FOUND_MESSAGE;
    case CINEMA_ALREADY_EXISTS_REASON:
      return CINEMA_ALREADY_EXISTS_MESSAGE;
    case CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON:
      return ESTABLISHMENT_NOT_IN_CITY_MESSAGE;
    case CINEMA_AGENDA_NOT_FOUND_REASON:
      return AGENDA_NOT_FOUND_MESSAGE;
    case CINEMA_AGENDA_EMPTY_REASON:
      return AGENDA_EMPTY_MESSAGE;
    case CINEMA_AGENDA_WEEK_INVALID_REASON:
      return WEEK_INVALID_MESSAGE;
    case CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON:
      return REPLACE_NOT_CONFIRMED_MESSAGE;
    case CINEMA_SESSION_OUT_OF_WEEK_REASON:
      return SESSION_OUT_OF_WEEK_MESSAGE;
    case CINEMA_COLLECTION_RUN_NOT_FOUND_REASON:
      return COLLECTION_RUN_NOT_FOUND_MESSAGE;
    case CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON:
      return QUOTA_EXCEEDED_MESSAGE;
    case CINEMA_COLLECTION_URL_INVALID_REASON:
      return URL_INVALID_MESSAGE;
    case CINEMA_PROGRAMMING_URL_INVALID_REASON:
      return PROGRAMMING_URL_INVALID_MESSAGE;
    case CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON:
      return TEMPLATE_PROPOSAL_NOT_FOUND_MESSAGE;
    case CINEMA_TEMPLATE_NOT_PROPOSED_REASON:
      return TEMPLATE_NOT_PROPOSED_MESSAGE;
    default:
      return 'Não foi possível concluir a operação. Tente novamente.';
  }
}
