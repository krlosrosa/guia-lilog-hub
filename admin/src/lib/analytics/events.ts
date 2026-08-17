/** Typed GA4 events — mirrors docs/skills/guia-comercial-analytics-metrics/events-catalog.json */

export type SubscriptionStatusAnalytics =
  | 'trial'
  | 'active'
  | 'grace'
  | 'suspended'
  | 'awaiting_pricing'
  | 'canceled';

export type BillingTypeAnalytics = 'card' | 'pix';

export type ItemTypeAnalytics = 'base' | 'module' | 'service';

export type ConfigTargetAnalytics =
  | 'city_price'
  | 'catalog_module'
  | 'catalog_service';

export type ClientPaymentStatusAnalytics =
  | 'trial'
  | 'active'
  | 'grace'
  | 'suspended';

export type CheckoutResultAnalytics =
  | 'processing'
  | 'confirmed'
  | 'canceled'
  | 'expired'
  | 'failed'
  | 'poll_timeout';

export type CollectionResultAnalytics = 'succeeded' | 'failed';

export type AnalyticsEvent =
  | {
      name: 'owner_subscription_start_click';
      params: { subscription_status: SubscriptionStatusAnalytics };
    }
  | {
      name: 'owner_subscription_cancel_start';
      params: { subscription_status: SubscriptionStatusAnalytics };
    }
  | {
      name: 'owner_subscription_cancel_confirm';
      params: {
        subscription_status: SubscriptionStatusAnalytics;
        has_reason: boolean;
      };
    }
  | {
      name: 'owner_subscription_cancel_error';
      params: { subscription_status: SubscriptionStatusAnalytics };
    }
  | {
      name: 'owner_checkout_redirected';
      params: {
        item_type: ItemTypeAnalytics;
        value: number;
      };
    }
  | {
      name: 'owner_checkout_returned';
      params: { checkout_result: CheckoutResultAnalytics };
    }
  | {
      name: 'owner_checkout_completed';
      params: {
        billing_type: BillingTypeAnalytics;
        item_type: ItemTypeAnalytics;
        value: number;
      };
    }
  | {
      name: 'owner_addon_contracted';
      params: {
        item_type: 'module' | 'service';
        billing_type: BillingTypeAnalytics;
        value: number;
      };
    }
  | {
      name: 'owner_reviews_viewed';
      params: { review_state: 'with_reviews' | 'empty' };
    }
  | {
      name: 'owner_review_filter_applied';
      params: {
        review_filter: 'unanswered' | 'answered' | 'rating' | 'sort';
      };
    }
  | {
      name: 'owner_review_reply_submitted';
      params: { review_rating: number };
    }
  | { name: 'owner_review_reply_updated'; params: Record<string, never> }
  | {
      name: 'owner_review_reported';
      params: {
        review_report_reason:
          | 'offensive'
          | 'fake_or_spam'
          | 'not_a_customer'
          | 'other';
      };
    }
  | { name: 'franchisee_commission_viewed'; params: Record<string, never> }
  | {
      name: 'franchisee_client_monitored';
      params: { client_payment_status: ClientPaymentStatusAnalytics };
    }
  | {
      name: 'admin_pricing_catalog_updated';
      params: { config_target: ConfigTargetAnalytics };
    }
  | { name: 'franchisee_campaign_list_viewed'; params: Record<string, never> }
  | { name: 'franchisee_agent_catalog_viewed'; params: Record<string, never> }
  | { name: 'franchisee_brand_profile_saved'; params: Record<string, never> }
  | {
      name: 'franchisee_onboarding_started';
      params: { agent_key: string };
    }
  | {
      name: 'franchisee_onboarding_question_answered';
      params: { agent_key: string; slot: string };
    }
  | {
      name: 'franchisee_content_generated';
      params: { agent_key: string };
    }
  | {
      name: 'franchisee_content_refined';
      params: { agent_key: string };
    }
  | {
      name: 'franchisee_image_generation_retried';
      params: { agent_key: string };
    }
  | {
      name: 'admin_guide_assistant_test_message';
      params: { city_slug: string };
    }
  | {
      name: 'guide_assistant_fallback_shown';
      params: { city_slug: string };
    }
  | {
      name: 'franchisee_cinema_collection_started';
      params: {
        extraction_layer?: string;
        force_ai?: boolean;
      };
    }
  | {
      name: 'franchisee_cinema_collection_completed';
      params: {
        collection_result: CollectionResultAnalytics;
        extraction_layer?: string;
      };
    }
  | { name: 'franchisee_cinema_agenda_saved'; params: Record<string, never> }
  | { name: 'franchisee_cinema_agenda_finalized'; params: Record<string, never> };

export type AnalyticsEventName = AnalyticsEvent['name'];

export type AnalyticsEventParams<E extends AnalyticsEventName> = Extract<
  AnalyticsEvent,
  { name: E }
>['params'];
