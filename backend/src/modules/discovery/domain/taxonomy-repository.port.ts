export type CategoryContext = {
  categoryId: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  subcategoryId: string | null;
  subcategorySlug: string | null;
  subcategoryName: string | null;
  legacyEnum: string | null;
};

export type EstablishmentSemanticSource = {
  establishmentId: string;
  cityId: string;
  name: string;
  description: string | null;
  neighborhood: string | null;
  cityName: string | null;
  category: CategoryContext;
  attributeNames: string[];
  synonyms: string[];
};

export abstract class TaxonomyRepository {
  abstract findCategoryIdByLegacyEnum(
    legacyEnum: string,
  ): Promise<string | null>;

  abstract findCategoryIdBySlug(slug: string): Promise<string | null>;

  abstract findEstablishmentSemanticSource(
    establishmentId: string,
  ): Promise<EstablishmentSemanticSource | null>;

  abstract findAttributeIdsBySlugs(
    slugs: string[],
  ): Promise<Map<string, string>>;

  abstract findSynonymsForCategoryIds(
    categoryIds: string[],
    cityId: string,
  ): Promise<string[]>;
}
