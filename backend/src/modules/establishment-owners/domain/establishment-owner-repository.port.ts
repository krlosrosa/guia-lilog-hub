import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

export abstract class EstablishmentOwnerRepository {
  abstract findByUserId(userId: string): Promise<EstablishmentOwner | null>;

  abstract save(owner: EstablishmentOwner): Promise<EstablishmentOwner>;
}

export type IEstablishmentOwnerRepository = EstablishmentOwnerRepository;

