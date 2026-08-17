import {
  CITY_SCOPE_FORBIDDEN_REASON,
  TAXONOMY_CROSS_CITY_REASON,
  TAXONOMY_GLOBAL_READONLY_REASON,
  TAXONOMY_LINK_SCOPE_REASON,
} from '~/features/taxonomy-city/taxonomy-city.types';
import { mapTaxonomyReasonToMessage } from '~/features/taxonomy/taxonomy-reason-messages';

const CITY_SCOPE_FORBIDDEN_MESSAGE =
  'Você não tem permissão para gerenciar a taxonomia desta cidade.';
const GLOBAL_READONLY_MESSAGE =
  'Itens globais não podem ser editados — apenas ativados ou desativados na cidade.';
const CROSS_CITY_MESSAGE =
  'A categoria-pai selecionada pertence a outra cidade ou escopo inválido.';
const LINK_SCOPE_MESSAGE =
  'O vínculo só pode usar categorias efetivas desta cidade.';

export function mapCityTaxonomyReasonToMessage(
  reason: string | undefined,
): string {
  switch (reason) {
    case CITY_SCOPE_FORBIDDEN_REASON:
      return CITY_SCOPE_FORBIDDEN_MESSAGE;
    case TAXONOMY_GLOBAL_READONLY_REASON:
      return GLOBAL_READONLY_MESSAGE;
    case TAXONOMY_CROSS_CITY_REASON:
      return CROSS_CITY_MESSAGE;
    case TAXONOMY_LINK_SCOPE_REASON:
      return LINK_SCOPE_MESSAGE;
    default:
      return mapTaxonomyReasonToMessage(reason);
  }
}

export const cityTaxonomyReasonMessages = {
  cityScopeForbidden: CITY_SCOPE_FORBIDDEN_MESSAGE,
  globalReadonly: GLOBAL_READONLY_MESSAGE,
  crossCity: CROSS_CITY_MESSAGE,
  linkScope: LINK_SCOPE_MESSAGE,
} as const;
