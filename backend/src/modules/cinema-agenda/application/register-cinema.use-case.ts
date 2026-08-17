import { ConflictException, Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import { parseAdorocinemaTheaterUrl } from '~/modules/cinema-agenda/domain/adorocinema-url.util';
import {
  CINEMA_ALREADY_EXISTS_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON,
  CINEMA_PROGRAMMING_URL_INVALID_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';

type RegisterCinemaBaseInput = {
  actor: DiscoveryActor;
  cityId: string;
  programmingUrl: string;
};

export type RegisterCinemaInput = RegisterCinemaBaseInput &
  (
    | { establishmentId: string; name?: never; addressLine?: never }
    | {
        establishmentId?: never;
        name: string;
        addressLine?: string | null;
      }
  );

export type RegisterCinemaOutput =
  | {
      success: true;
      cinema: {
        id: string;
        cityId: string;
        establishmentId: string | null;
        name: string;
        addressLine: string | null;
        programmingUrl: string;
      };
    }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON
        | typeof CINEMA_ALREADY_EXISTS_REASON
        | typeof CINEMA_PROGRAMMING_URL_INVALID_REASON;
    };

@Injectable()
export class RegisterCinemaUseCase extends AbstractUseCase<
  RegisterCinemaInput,
  RegisterCinemaOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cinemaRepository: CinemaRepository,
    private readonly establishmentsFacade: EstablishmentsFacade,
  ) {
    super();
  }

  async execute(input: RegisterCinemaInput): Promise<RegisterCinemaOutput> {
    const denied = await assertCinemaCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const parsedProgrammingUrl = parseAdorocinemaTheaterUrl(input.programmingUrl);
    if (!parsedProgrammingUrl.ok) {
      return {
        success: false,
        reason: CINEMA_PROGRAMMING_URL_INVALID_REASON,
      };
    }

    let name: string;
    let establishmentId: string | null = null;
    let addressLine: string | null = null;

    if ('establishmentId' in input && input.establishmentId) {
      const establishment =
        await this.establishmentsFacade.findRegistrationContextById(
          input.establishmentId,
        );

      if (!establishment || establishment.cityId !== input.cityId) {
        return {
          success: false,
          reason: CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON,
        };
      }

      establishmentId = establishment.establishmentId;
      name = establishment.name;
    } else {
      const standaloneInput = input as RegisterCinemaBaseInput & {
        name: string;
        addressLine?: string | null;
      };
      name = standaloneInput.name.trim();
      addressLine = standaloneInput.addressLine?.trim() ?? null;
    }

    try {
      const cinema = await this.cinemaRepository.create({
        cityId: input.cityId,
        establishmentId,
        name,
        addressLine,
        programmingUrl: parsedProgrammingUrl.canonicalUrl,
      });

      return {
        success: true,
        cinema: {
          id: cinema.id,
          cityId: cinema.cityId,
          establishmentId: cinema.establishmentId,
          name: cinema.name,
          addressLine: cinema.addressLine,
          programmingUrl: parsedProgrammingUrl.canonicalUrl,
        },
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        return { success: false, reason: CINEMA_ALREADY_EXISTS_REASON };
      }

      throw error;
    }
  }
}
