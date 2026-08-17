import {
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_INVALID_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
} from '~/features/establishment-owner/establishment.types';

const CATEGORY_NOT_IN_CITY_MESSAGE =
  'A categoria selecionada não está disponível na sua cidade.';
const SUBCATEGORY_REQUIRED_MESSAGE =
  'Selecione uma subcategoria para a categoria escolhida.';
const ATTRIBUTE_NOT_ALLOWED_MESSAGE =
  'Um ou mais atributos selecionados não são permitidos para esta categoria.';
const CATEGORY_INVALID_MESSAGE =
  'A categoria selecionada é inválida. Escolha outra opção.';

export function mapEstablishmentTaxonomyReasonToMessage(
  reason: string | undefined,
): string {
  switch (reason) {
    case ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON:
      return CATEGORY_NOT_IN_CITY_MESSAGE;
    case ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON:
      return SUBCATEGORY_REQUIRED_MESSAGE;
    case ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON:
      return ATTRIBUTE_NOT_ALLOWED_MESSAGE;
    case ESTABLISHMENT_CATEGORY_INVALID_REASON:
      return CATEGORY_INVALID_MESSAGE;
    default:
      return 'Não foi possível salvar a classificação do estabelecimento.';
  }
}

export const establishmentTaxonomyReasonMessages = {
  categoryNotInCity: CATEGORY_NOT_IN_CITY_MESSAGE,
  subcategoryRequired: SUBCATEGORY_REQUIRED_MESSAGE,
  attributeNotAllowed: ATTRIBUTE_NOT_ALLOWED_MESSAGE,
  categoryInvalid: CATEGORY_INVALID_MESSAGE,
} as const;
