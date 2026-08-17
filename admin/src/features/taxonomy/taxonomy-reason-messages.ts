import {
  CURATION_NOT_FOUND_REASON,
  TAXONOMY_CYCLE_REASON,
  TAXONOMY_HAS_DEPENDENCIES_REASON,
  TAXONOMY_NOT_FOUND_REASON,
  TAXONOMY_SLUG_DUPLICATE_REASON,
  TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/features/taxonomy/taxonomy.types';

const SLUG_DUPLICATE_MESSAGE =
  'Já existe um registro com este slug. Escolha outro identificador.';
const CYCLE_MESSAGE =
  'Não é possível definir esta categoria-pai: criaria um ciclo na hierarquia.';
const DEPENDENCIES_MESSAGE =
  'Esta categoria possui dependências (subcategorias ou estabelecimentos). Desative-a em vez de excluir.';
const SYNONYM_DUPLICATE_MESSAGE =
  'Este termo já existe para o alvo selecionado (comparação sem distinção de maiúsculas).';
const NOT_FOUND_MESSAGE = 'Registro de taxonomia não encontrado.';
const CURATION_NOT_FOUND_MESSAGE = 'Estabelecimento não encontrado para curadoria.';

export function mapTaxonomyReasonToMessage(reason: string | undefined): string {
  switch (reason) {
    case TAXONOMY_SLUG_DUPLICATE_REASON:
      return SLUG_DUPLICATE_MESSAGE;
    case TAXONOMY_CYCLE_REASON:
      return CYCLE_MESSAGE;
    case TAXONOMY_HAS_DEPENDENCIES_REASON:
      return DEPENDENCIES_MESSAGE;
    case TAXONOMY_SYNONYM_DUPLICATE_REASON:
      return SYNONYM_DUPLICATE_MESSAGE;
    case TAXONOMY_NOT_FOUND_REASON:
      return NOT_FOUND_MESSAGE;
    case CURATION_NOT_FOUND_REASON:
      return CURATION_NOT_FOUND_MESSAGE;
    default:
      return 'Não foi possível concluir a operação.';
  }
}

export const taxonomyReasonMessages = {
  slugDuplicate: SLUG_DUPLICATE_MESSAGE,
  cycle: CYCLE_MESSAGE,
  dependencies: DEPENDENCIES_MESSAGE,
  synonymDuplicate: SYNONYM_DUPLICATE_MESSAGE,
  notFound: NOT_FOUND_MESSAGE,
  curationNotFound: CURATION_NOT_FOUND_MESSAGE,
} as const;
