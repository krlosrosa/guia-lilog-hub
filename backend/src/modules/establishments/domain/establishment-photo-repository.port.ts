export interface EstablishmentPhoto {
  id: string;
  establishmentId: string;
  storageKey: string;
  sortOrder: number;
  createdAt: Date;
}

export abstract class EstablishmentPhotoRepository {
  abstract countByEstablishmentId(establishmentId: string): Promise<number>;

  abstract listByEstablishmentId(
    establishmentId: string,
  ): Promise<EstablishmentPhoto[]>;

  abstract findById(photoId: string): Promise<EstablishmentPhoto | null>;

  abstract create(input: {
    establishmentId: string;
    storageKey: string;
    sortOrder: number;
  }): Promise<EstablishmentPhoto>;

  abstract deleteById(photoId: string): Promise<void>;
}
