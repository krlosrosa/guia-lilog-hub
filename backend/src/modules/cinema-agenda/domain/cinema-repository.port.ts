export type CinemaRecord = {
  id: string;
  cityId: string;
  establishmentId: string | null;
  name: string;
  addressLine: string | null;
  programmingUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateCinemaInput = {
  cityId: string;
  establishmentId?: string | null;
  name: string;
  addressLine?: string | null;
  programmingUrl?: string | null;
};

export abstract class CinemaRepository {
  abstract create(input: CreateCinemaInput): Promise<CinemaRecord>;

  abstract findById(id: string, cityId: string): Promise<CinemaRecord | null>;

  abstract findByCityAndName(
    cityId: string,
    name: string,
  ): Promise<CinemaRecord | null>;

  abstract listByCity(cityId: string): Promise<CinemaRecord[]>;
}
