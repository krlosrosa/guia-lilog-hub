import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CitiesFacade } from '~/modules/cities/application/facades/cities.facade';
import {
  GUIDE_ASSISTANT_CITY_INACTIVE_REASON,
  GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON,
  type GuideAssistantFailureReason,
} from '~/modules/guide-assistant/domain/guide-assistant-reason-codes';
import { MessagingChannelRepository } from '~/modules/guide-assistant/domain/messaging-channel-repository.port';

export type ResolveCityForChannelInput = {
  citySlug?: string;
  channelExternalId?: string;
};

export type ResolvedCity = {
  id: string;
  name: string;
  slug: string;
  hostname: string | null;
  channelId: string | null;
};

export type ResolveCityForChannelOutput =
  | { success: true; city: ResolvedCity }
  | { success: false; reason: GuideAssistantFailureReason };

@Injectable()
export class ResolveCityForChannelUseCase extends AbstractUseCase<
  ResolveCityForChannelInput,
  ResolveCityForChannelOutput
> {
  constructor(
    private readonly citiesFacade: CitiesFacade,
    private readonly messagingChannelRepository: MessagingChannelRepository,
  ) {
    super();
  }

  async execute(
    input: ResolveCityForChannelInput,
  ): Promise<ResolveCityForChannelOutput> {
    if (input.citySlug) {
      const city = await this.citiesFacade.findBySlug(input.citySlug);

      if (!city) {
        return { success: false, reason: GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON };
      }

      if (city.isActive === false) {
        return { success: false, reason: GUIDE_ASSISTANT_CITY_INACTIVE_REASON };
      }

      return {
        success: true,
        city: {
          id: city.cityId,
          name: city.name,
          slug: city.slug,
          hostname: city.hostname,
          channelId: null,
        },
      };
    }

    if (input.channelExternalId) {
      const channel = await this.messagingChannelRepository.findByExternalId(
        input.channelExternalId,
      );

      if (!channel || !channel.isActive) {
        return { success: false, reason: GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON };
      }

      const city = await this.citiesFacade.findLocationById(channel.cityId);

      if (!city) {
        return { success: false, reason: GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON };
      }

      const details = await this.citiesFacade.findBySlug(city.slug);

      if (!details || details.isActive === false) {
        return { success: false, reason: GUIDE_ASSISTANT_CITY_INACTIVE_REASON };
      }

      return {
        success: true,
        city: {
          id: details.cityId,
          name: details.name,
          slug: details.slug,
          hostname: details.hostname,
          channelId: channel.id,
        },
      };
    }

    return { success: false, reason: GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON };
  }
}
