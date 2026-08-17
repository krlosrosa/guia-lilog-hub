export type MessagingChannelProvider =
  | 'LOCAL_TEST'
  | 'META_CLOUD'
  | 'EVOLUTION'
  | 'OTHER';

export type MessagingChannelRecord = {
  id: string;
  cityId: string;
  provider: MessagingChannelProvider;
  externalId: string;
  credentials: Record<string, unknown>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type CreateMessagingChannelInput = {
  cityId: string;
  provider: MessagingChannelProvider;
  externalId: string;
  credentials?: Record<string, unknown>;
  isActive?: boolean;
};

export type UpsertMessagingChannelInput = CreateMessagingChannelInput;

export abstract class MessagingChannelRepository {
  abstract findByCityId(cityId: string): Promise<MessagingChannelRecord | null>;

  abstract findByExternalId(
    externalId: string,
  ): Promise<MessagingChannelRecord | null>;

  abstract create(
    input: CreateMessagingChannelInput,
  ): Promise<MessagingChannelRecord>;

  abstract upsert(
    input: UpsertMessagingChannelInput,
  ): Promise<MessagingChannelRecord>;
}
