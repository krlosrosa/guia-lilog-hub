import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Request } from 'express';

import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { resolveCityContext } from '~/common/city-context/parse-city-context';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';

export const CITY_CONTEXT_REQUEST_KEY = 'cityContextId' as const;

type RequestWithCityContext = Request & {
  [CITY_CONTEXT_REQUEST_KEY]?: string;
};

@Injectable()
export class CityContextGuard implements CanActivate {
  constructor(private readonly cityRepository: CityRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithCityContext>();
    const result = await resolveCityContext(
      this.cityRepository,
      request.headers[CITY_CONTEXT_HEADER],
    );

    if (!result.success) {
      if (result.reason === CITY_NOT_FOUND_REASON) {
        throw new NotFoundException({ reason: result.reason });
      }

      throw new BadRequestException({ reason: result.reason });
    }

    request[CITY_CONTEXT_REQUEST_KEY] = result.cityId;
    return true;
  }
}
