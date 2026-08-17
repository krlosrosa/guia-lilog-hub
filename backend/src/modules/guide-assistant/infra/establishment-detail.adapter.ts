import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { CitiesFacade } from '~/modules/cities/application/facades/cities.facade';
import type { BusinessHoursValue } from '~/modules/establishments/domain/business-hours.vo';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  EstablishmentDetailPort,
  type EstablishmentPublicDetail,
} from '~/modules/guide-assistant/application/gateways/establishment-detail.port';
import { buildProfileUrl } from '~/modules/guide-assistant/domain/build-profile-url';

@Injectable()
export class EstablishmentDetailAdapter extends EstablishmentDetailPort {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly citiesFacade: CitiesFacade,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async findPublicDetailByIds(
    cityId: string,
    ids: string[],
  ): Promise<Map<string, EstablishmentPublicDetail>> {
    if (ids.length === 0) {
      return new Map();
    }

    const city = await this.citiesFacade.findLocationById(cityId);
    if (!city) {
      return new Map();
    }

    const establishments = await this.establishmentRepository.findByIds(ids);
    const publicBaseDomain = this.configService.getOrThrow<string>(
      'APP_PUBLIC_BASE_DOMAIN',
    );
    const profileUrl = buildProfileUrl({
      slug: city.slug,
      hostname: city.hostname,
      publicBaseDomain,
    });
    const now = new Date();
    const details = new Map<string, EstablishmentPublicDetail>();

    for (const id of ids) {
      const establishment = establishments.get(id);
      if (!establishment || establishment.cityId !== cityId || !establishment.isActive) {
        continue;
      }

      details.set(id, {
        establishmentId: establishment.id,
        name: establishment.name,
        neighborhood: establishment.toDto().neighborhood,
        slug: establishment.slug.toString(),
        hoursSummary: buildHoursSummary(establishment.businessHours, now),
        phone: establishment.phone?.toString() ?? null,
        whatsapp: establishment.whatsapp?.toString() ?? null,
        profileUrl,
      });
    }

    return details;
  }
}

function buildHoursSummary(
  businessHours: BusinessHoursValue | null,
  referenceDate: Date,
): string {
  if (!businessHours) {
    return 'Horário não informado';
  }

  return businessHours.isOpenAt(referenceDate)
    ? 'Aberto agora'
    : 'Fechado no momento';
}
