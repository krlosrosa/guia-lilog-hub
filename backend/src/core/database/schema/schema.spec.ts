import { getTableColumns } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';

import { asaasCustomers } from '~/core/database/schema/asaas-customers.schema';
import {
  messagingChannelProviderEnum,
  messagingChannels,
} from '~/core/database/schema/assistant-channels.schema';
import {
  assistantConversationStatusEnum,
  assistantConversations,
} from '~/core/database/schema/assistant-conversations.schema';
import {
  assistantMessageRoleEnum,
  assistantMessages,
} from '~/core/database/schema/assistant-messages.schema';
import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import { checkoutSessions } from '~/core/database/schema/checkout-sessions.schema';
import { cities } from '~/core/database/schema/cities.schema';
import { cityPrices } from '~/core/database/schema/city-prices.schema';
import { commissions } from '~/core/database/schema/commissions.schema';
import { establishmentOwners } from '~/core/database/schema/establishment-owners.schema';
import { establishmentPhotos } from '~/core/database/schema/establishment-photos.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import {
  franchiseeCities,
  franchisees,
} from '~/core/database/schema/franchisees.schema';
import { invoices } from '~/core/database/schema/invoices.schema';
import {
  marketingAgents,
  marketingAgentVersions,
  marketingGlobalInstructions,
} from '~/core/database/schema/marketing-config.schema';
import {
  marketingBrandProfiles,
  marketingCampaigns,
  marketingOnboardingSessions,
  marketingUsageQuota,
} from '~/core/database/schema/marketing-franchisee.schema';
import {
  marketingPosts,
  marketingPostVersions,
  marketingPostImages,
} from '~/core/database/schema/marketing-posts.schema';
import { servicePurchases } from '~/core/database/schema/service-purchases.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';
import { users } from '~/core/database/schema/users.schema';
import { webhookEvents } from '~/core/database/schema/webhook-events.schema';

function indexNames(table: Parameters<typeof getTableConfig>[0]): string[] {
  return getTableConfig(table).indexes
    .map((idx) => idx.config.name)
    .filter((name): name is string => name !== undefined);
}

describe('domain schema', () => {
  it('defines users columns required by techspec', () => {
    const columns = getTableColumns(users);
    expect(columns.email).toBeDefined();
    expect(columns.passwordHash).toBeDefined();
    expect(columns.authProvider).toBeDefined();
    expect(columns.externalId).toBeDefined();
    expect(columns.role).toBeDefined();
    expect(columns.mustChangePassword).toBeDefined();
  });

  it('defines cities columns required by techspec', () => {
    const columns = getTableColumns(cities);
    expect(columns.name).toBeDefined();
    expect(columns.stateCode).toBeDefined();
    expect(columns.slug).toBeDefined();
    expect(columns.hostname).toBeDefined();
    expect(columns.country).toBeDefined();
    expect(columns.isActive).toBeDefined();
  });

  it('defines franchisees columns required by techspec', () => {
    const columns = getTableColumns(franchisees);
    expect(columns.userId).toBeDefined();
    expect(columns.name).toBeDefined();
    expect(columns.phone).toBeDefined();
    expect(columns.commissionRate).toBeDefined();
    expect(columns.isActive).toBeDefined();
  });

  it('defines franchisee_cities link columns', () => {
    const columns = getTableColumns(franchiseeCities);
    expect(columns.franchiseeId).toBeDefined();
    expect(columns.cityId).toBeDefined();
  });

  it('defines establishment_owners columns required by techspec', () => {
    const columns = getTableColumns(establishmentOwners);
    expect(columns.userId).toBeDefined();
    expect(columns.name).toBeDefined();
    expect(columns.phone).toBeDefined();
    expect(columns.isActive).toBeDefined();
  });

  it('defines establishments columns required by techspec', () => {
    const columns = getTableColumns(establishments);
    expect(columns.ownerId).toBeDefined();
    expect(columns.cityId).toBeDefined();
    expect(columns.name).toBeDefined();
    expect(columns.slug).toBeDefined();
    expect(columns.description).toBeDefined();
    expect(columns.category).toBeDefined();
    expect(columns.categoryId).toBeDefined();
    expect(columns.categorySource).toBeDefined();
    expect(columns.location).toBeDefined();
    expect(columns.addressCity).toBeDefined();
    expect(columns.addressState).toBeDefined();
    expect(columns.businessHours).toBeDefined();
    expect(columns.isComplete).toBeDefined();
    expect(columns.isActive).toBeDefined();
  });

  it('defines establishment_photos columns required by techspec', () => {
    const columns = getTableColumns(establishmentPhotos);
    expect(columns.establishmentId).toBeDefined();
    expect(columns.storageKey).toBeDefined();
    expect(columns.sortOrder).toBeDefined();
  });

  it('defines city_prices columns required by techspec', () => {
    const columns = getTableColumns(cityPrices);
    expect(columns.cityId).toBeDefined();
    expect(columns.monthlyPrice).toBeDefined();
  });

  it('defines catalog_items columns required by techspec', () => {
    const columns = getTableColumns(catalogItems);
    expect(columns.type).toBeDefined();
    expect(columns.name).toBeDefined();
    expect(columns.description).toBeDefined();
    expect(columns.price).toBeDefined();
    expect(columns.isActive).toBeDefined();
  });

  it('defines asaas_customers columns required by techspec', () => {
    const columns = getTableColumns(asaasCustomers);
    expect(columns.ownerId).toBeDefined();
    expect(columns.asaasCustomerId).toBeDefined();
  });

  it('defines subscriptions columns required by techspec', () => {
    const columns = getTableColumns(subscriptions);
    expect(columns.establishmentId).toBeDefined();
    expect(columns.kind).toBeDefined();
    expect(columns.catalogItemId).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.billingType).toBeDefined();
    expect(columns.contractedPrice).toBeDefined();
    expect(columns.nextDueDate).toBeDefined();
    expect(columns.graceEndsAt).toBeDefined();
    expect(columns.paidUntil).toBeDefined();
    expect(columns.asaasSubscriptionId).toBeDefined();
    expect(columns.cardBrand).toBeDefined();
    expect(columns.cardLast4).toBeDefined();
    expect(columns.canceledAt).toBeDefined();
    expect(columns.cancellationReason).toBeDefined();
    expect(columns.cancellationNotes).toBeDefined();
  });

  it('defines service_purchases columns required by techspec', () => {
    const columns = getTableColumns(servicePurchases);
    expect(columns.establishmentId).toBeDefined();
    expect(columns.catalogItemId).toBeDefined();
    expect(columns.price).toBeDefined();
    expect(columns.billingType).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.asaasPaymentId).toBeDefined();
  });

  it('defines invoices columns required by techspec', () => {
    const columns = getTableColumns(invoices);
    expect(columns.asaasPaymentId).toBeDefined();
    expect(columns.subscriptionId).toBeDefined();
    expect(columns.servicePurchaseId).toBeDefined();
    expect(columns.establishmentId).toBeDefined();
    expect(columns.cityId).toBeDefined();
    expect(columns.amount).toBeDefined();
    expect(columns.billingType).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.dueDate).toBeDefined();
    expect(columns.paidAt).toBeDefined();
    expect(columns.invoiceUrl).toBeDefined();
  });

  it('defines invoices query index for establishment/date panel', () => {
    expect(indexNames(invoices)).toContain(
      'invoices_establishment_id_due_date_idx',
    );
  });

  it('defines commissions columns required by techspec', () => {
    const columns = getTableColumns(commissions);
    expect(columns.invoiceId).toBeDefined();
    expect(columns.franchiseeId).toBeDefined();
    expect(columns.establishmentId).toBeDefined();
    expect(columns.cityId).toBeDefined();
    expect(columns.rate).toBeDefined();
    expect(columns.baseAmount).toBeDefined();
    expect(columns.amount).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.invoiceId.isUnique).toBe(true);
  });

  it('defines commissions query index for franchisee/date panel', () => {
    expect(indexNames(commissions)).toContain(
      'commissions_franchisee_id_created_at_idx',
    );
  });

  it('defines webhook_events columns required by techspec', () => {
    const columns = getTableColumns(webhookEvents);
    expect(columns.asaasEventId).toBeDefined();
    expect(columns.eventType).toBeDefined();
    expect(columns.payload).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.attempts).toBeDefined();
    expect(columns.error).toBeDefined();
    expect(columns.asaasEventId.isUnique).toBe(true);
  });

  it('defines checkout_sessions columns required by techspec', () => {
    const columns = getTableColumns(checkoutSessions);
    expect(columns.ownerId).toBeDefined();
    expect(columns.establishmentId).toBeDefined();
    expect(columns.cityId).toBeDefined();
    expect(columns.intent).toBeDefined();
    expect(columns.catalogItemId).toBeDefined();
    expect(columns.replacesSubscriptionId).toBeDefined();
    expect(columns.amount).toBeDefined();
    expect(columns.asaasCustomerId).toBeDefined();
    expect(columns.asaasCheckoutId).toBeDefined();
    expect(columns.checkoutUrl).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.splitSnapshot).toBeDefined();
    expect(columns.asaasSubscriptionId).toBeDefined();
    expect(columns.asaasPaymentId).toBeDefined();
    expect(columns.expiresAt).toBeDefined();
    expect(columns.fulfilledAt).toBeDefined();
    expect(columns.failureReason).toBeDefined();
    expect(columns.deletedAt).toBeDefined();
    expect(columns.asaasCheckoutId.isUnique).toBe(true);
  });

  it('keeps catalog_item_id nullable so base and card-change intents fit', () => {
    const columns = getTableColumns(checkoutSessions);
    expect(columns.catalogItemId.notNull).toBe(false);
    expect(columns.replacesSubscriptionId.notNull).toBe(false);
    expect(columns.expiresAt.notNull).toBe(true);
  });

  it('keeps asaas_customer_id nullable: the payer becomes a customer on the hosted page', () => {
    const columns = getTableColumns(checkoutSessions);
    expect(columns.asaasCustomerId.notNull).toBe(false);
  });

  it('defines checkout_sessions indexes required by reconciliation and expiry', () => {
    expect(indexNames(checkoutSessions)).toEqual(
      expect.arrayContaining([
        'checkout_sessions_open_intent_unique',
        'checkout_sessions_status_expires_at_idx',
      ]),
    );
  });

  it('defines marketing config tables required by techspec', () => {
    expect(getTableColumns(marketingAgents).key).toBeDefined();
    expect(getTableColumns(marketingAgentVersions).interviewPolicy).toBeDefined();
    expect(getTableColumns(marketingGlobalInstructions).content).toBeDefined();
  });

  it('defines marketing franchisee tables required by techspec', () => {
    expect(getTableColumns(marketingBrandProfiles).palette).toBeDefined();
    expect(getTableColumns(marketingCampaigns).agentVersionId).toBeDefined();
    expect(getTableColumns(marketingOnboardingSessions).answers).toBeDefined();
    expect(getTableColumns(marketingUsageQuota).aiCallsCount).toBeDefined();
  });

  it('defines marketing post tables required by techspec', () => {
    expect(getTableColumns(marketingPosts).payload).toBeDefined();
    expect(getTableColumns(marketingPostVersions).version).toBeDefined();
    expect(getTableColumns(marketingPostImages).storageKey).toBeDefined();
  });

  it('defines messaging_channels columns required by techspec', () => {
    const columns = getTableColumns(messagingChannels);
    expect(columns.cityId).toBeDefined();
    expect(columns.provider).toBeDefined();
    expect(columns.externalId).toBeDefined();
    expect(columns.credentials).toBeDefined();
    expect(columns.isActive).toBeDefined();
    expect(columns.deletedAt).toBeDefined();
    expect(columns.cityId.isUnique).toBe(true);
    expect(columns.externalId.isUnique).toBe(true);
  });

  it('defines assistant_conversations columns and channel sender index', () => {
    const columns = getTableColumns(assistantConversations);
    expect(columns.cityId).toBeDefined();
    expect(columns.channelId).toBeDefined();
    expect(columns.senderRef).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.startedAt).toBeDefined();
    expect(columns.lastActivityAt).toBeDefined();
    expect(columns.channelId.notNull).toBe(false);
    expect(indexNames(assistantConversations)).toContain(
      'assistant_conversations_channel_sender_idx',
    );
  });

  it('defines assistant_messages columns and partial unique provider id', () => {
    const columns = getTableColumns(assistantMessages);
    expect(columns.conversationId).toBeDefined();
    expect(columns.role).toBeDefined();
    expect(columns.text).toBeDefined();
    expect(columns.suggestedEstablishmentIds).toBeDefined();
    expect(columns.isFallback).toBeDefined();
    expect(columns.providerMessageId).toBeDefined();
    expect(columns.providerMessageId.notNull).toBe(false);
    expect(indexNames(assistantMessages)).toContain(
      'assistant_messages_provider_message_id_unique',
    );
  });

  it('defines assistant enums with expected values', () => {
    expect(messagingChannelProviderEnum.enumValues).toEqual([
      'LOCAL_TEST',
      'META_CLOUD',
      'EVOLUTION',
      'OTHER',
    ]);
    expect(assistantConversationStatusEnum.enumValues).toEqual([
      'ACTIVE',
      'EXPIRED',
    ]);
    expect(assistantMessageRoleEnum.enumValues).toEqual(['USER', 'ASSISTANT']);
  });

  it('defines taxonomy tables required by techspec', async () => {
    const {
      categories,
      attributes,
      taxonomySynonyms,
      cityTaxonomyActivations,
    } = await import('~/core/database/schema/taxonomy.schema');

    expect(getTableColumns(categories).legacyEnum).toBeDefined();
    expect(getTableColumns(categories).cityId).toBeDefined();
    expect(getTableColumns(attributes).slug).toBeDefined();
    expect(getTableColumns(attributes).cityId).toBeDefined();
    expect(getTableColumns(taxonomySynonyms).kind).toBeDefined();
    expect(getTableColumns(taxonomySynonyms).cityId).toBeDefined();

    const activationColumns = getTableColumns(cityTaxonomyActivations);
    expect(activationColumns.cityId).toBeDefined();
    expect(activationColumns.targetKind).toBeDefined();
    expect(activationColumns.targetId).toBeDefined();
    expect(activationColumns.isActive).toBeDefined();
    expect(activationColumns.deletedAt).toBeUndefined();

    expect(indexNames(categories)).toEqual(
      expect.arrayContaining([
        'categories_global_slug_unique',
        'categories_city_slug_unique',
        'categories_city_id_idx',
      ]),
    );
    expect(indexNames(attributes)).toEqual(
      expect.arrayContaining([
        'attributes_global_slug_unique',
        'attributes_city_slug_unique',
      ]),
    );
    expect(indexNames(taxonomySynonyms)).toEqual(
      expect.arrayContaining([
        'taxonomy_synonyms_global_kind_target_term_unique',
        'taxonomy_synonyms_city_kind_target_term_unique',
      ]),
    );
    expect(indexNames(cityTaxonomyActivations)).toContain(
      'city_taxonomy_activations_target_idx',
    );

    const { primaryKeys } = getTableConfig(cityTaxonomyActivations);
    expect(primaryKeys).toHaveLength(1);
    expect(primaryKeys[0]?.name).toBe('city_taxonomy_activations_pk');
  });

  it('defines category_attributes link columns required by techspec', async () => {
    const { categoryAttributes } = await import(
      '~/core/database/schema/taxonomy.schema'
    );

    const columns = getTableColumns(categoryAttributes);
    expect(columns.categoryId).toBeDefined();
    expect(columns.attributeId).toBeDefined();
    expect(columns.createdAt).toBeDefined();
    expect(columns.updatedAt).toBeUndefined();
    expect(columns.deletedAt).toBeUndefined();
    expect(indexNames(categoryAttributes)).toContain(
      'category_attributes_attribute_id_idx',
    );

    const { primaryKeys } = getTableConfig(categoryAttributes);
    expect(primaryKeys).toHaveLength(1);
    expect(primaryKeys[0]?.name).toBe('category_attributes_pk');
    expect(primaryKeys[0]?.columns.map((column) => column.name)).toEqual([
      'category_id',
      'attribute_id',
    ]);
  });
});
