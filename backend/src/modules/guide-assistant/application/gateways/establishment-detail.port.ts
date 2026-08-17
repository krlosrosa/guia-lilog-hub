export type EstablishmentPublicDetail = {
  establishmentId: string;
  name: string;
  neighborhood: string | null;
  slug: string;
  hoursSummary: string;
  phone: string | null;
  whatsapp: string | null;
  profileUrl: string;
};

export abstract class EstablishmentDetailPort {
  abstract findPublicDetailByIds(
    cityId: string,
    ids: string[],
  ): Promise<Map<string, EstablishmentPublicDetail>>;
}
