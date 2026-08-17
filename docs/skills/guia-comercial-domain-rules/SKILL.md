---
name: guia-comercial-domain-rules
description: Domain model and business rules of Guia Comercial — 39 tables across 7 PostgreSQL schemas (identity, geo, franchise, establishment, billing, marketing, assistant), 33 enums, value objects, and the enforced invariants incl. billing lifecycle, showcase eligibility, taxonomy scoping, the semantic ranking algorithm and the conversational guide (BR-80–BR-87). Generated from PRODUCT_CONTEXT_PACK.md §3–§4.
~tokens: 5900
---

# Guia Comercial — Domain Rules (L3)

**7 PG schemas / 39 tables / 33 enums / 18 tables with soft delete.** Schema files: `backend/src/core/database/schema/` (25 files), migrations `0000`–`0021`.

> ⚠️ The pool sets `search_path = identity, geo, franchise, establishment, billing, public, estabelecimento` (`core/database/drizzle.service.ts`). **`marketing` and `assistant` are absent** — qualify them explicitly.

## Entities — identity / geo / franchise
| Table | Schema | Key fields / constraints |
|---|---|---|
| `users` | identity | email unique; passwordHash nullable (Google); authProvider LOCAL\|GOOGLE; externalId partial-unique WHERE NOT NULL; role enum; mustChangePassword default true; soft delete |
| `cities` | geo | unique (lower(name), upper(stateCode)); slug required unique global (lower); hostname optional unique global (lower, partial); country default 'Brasil'; isActive; soft delete |
| `franchisees` | franchise | userId 1:1 unique FK; phone; commissionRate numeric(5,2); **asaasWalletId unique**; isActive; soft delete |
| `franchisee_cities` | franchise | unique (franchiseeId, cityId); index on cityId |

## Entities — establishment core
| Table | Key fields / constraints |
|---|---|
| `establishment_owners` | userId 1:1 unique FK; name; phone nullable; isActive; soft delete |
| `establishments` | ownerId FK, cityId FK; unique partial (cityId, lower(slug)); description ≤300; **`category` legacy enum + `category_id` FK + `category_source`**; CEP/street/number/complement/neighborhood/addressCity/addressState; `location geography(Point,4326)`; coverPhotoKey/logoKey; businessHours jsonb; phone/whatsapp/email/instagramOrSite; isComplete computed; isActive; **`billing_status`, `billing_eligible`, `billing_eligible_until`, `billing_status_source`, `billing_status_updated_at`**; soft delete. Partial index `establishments_vitrine_idx` on (cityId, name) WHERE active AND complete AND billingEligible AND not deleted |
| `establishment_photos` | establishmentId FK; storageKey; unique (establishmentId, sortOrder) |
| `establishment_reviews` | rating smallint CHECK 1–5; comment ≤1000; authorDisplayName/authorContact (denormalized, anonymous); replyText/repliedAt/replyUpdatedAt; indexes (establishmentId, createdAt DESC) and (establishmentId, rating); soft delete |
| `establishment_review_reports` | reviewId FK, reportedByOwnerId FK; reason enum; status enum default PENDING; **partial unique on reviewId WHERE status='PENDING' AND deleted_at IS NULL** |

## Entities — taxonomy (`taxonomy.schema.ts`)
| Table | Key fields / constraints |
|---|---|
| `categories` | `parent_id` hierarchy (**no FK declared**); `city_id` FK **nullable = global**; slug; name; legacyEnum; sortOrder; partial unique on lower(slug) WHERE cityId IS NULL, and on (cityId, lower(slug)) WHERE NOT NULL; soft delete |
| `attributes` | same global/local scoping pattern as categories; soft delete |
| `taxonomy_synonyms` | kind enum CATEGORY\|ATTRIBUTE; `target_id` **polymorphic, no FK**; cityId nullable; term; partial unique per scope on (kind, target, lower(term)); soft delete |
| `city_taxonomy_activations` | PK (cityId, targetKind, targetId); isActive default true — **opt-out: no row means active** |
| `category_attributes` | PK (categoryId, attributeId); `created_at` only — no updatedAt/deletedAt, the link is replaced wholesale by PUT |

## Entities — semantic layer (`establishment-semantic.schema.ts`)
| Table | Key fields / constraints |
|---|---|
| `establishment_semantic_profiles` | PK establishmentId (1:1); `source_hash` char(64); services/specialties/keywords jsonb default `[]`; suggestedCategoryId FK; confidence LOW\|MEDIUM\|HIGH; **`source` AI\|OWNER**; model; generatedAt |
| `establishment_embeddings` | PK establishmentId; `content_hash` char(64); **`embedding vector(1536)` NOT NULL**; model; dimensions int; status PENDING\|INDEXED\|STALE\|FAILED; failureReason; index on status; **HNSW index `vector_cosine_ops`** |
| `establishment_attributes` | PK (establishmentId, attributeId); **`source` OWNER\|AI** |

## Entities — billing
| Table | Key fields / constraints |
|---|---|
| `city_prices` | cityId unique; monthlyPrice numeric(10,2); soft delete |
| `catalog_items` | type MODULE\|SERVICE; name ≥2; price; isActive; soft delete |
| `subscriptions` | establishmentId FK; kind BASE\|MODULE; catalogItemId FK (null for BASE); status; billingType; contractedPrice; nextDueDate/graceEndsAt/paidUntil; asaasSubscriptionId unique; cardBrand/cardLast4; canceledAt; **partial unique on establishmentId WHERE kind='BASE' AND status<>'CANCELED'**; **partial unique on (establishmentId, catalogItemId) WHERE kind='MODULE' AND status<>'CANCELED'**; soft delete |
| `invoices` | asaasPaymentId unique; subscriptionId / servicePurchaseId FK (either); establishmentId, cityId; amount; billingType; status; dueDate; paidAt; invoiceUrl; index (establishmentId, dueDate) |
| `commissions` | **invoiceId unique 1:1**; franchiseeId, establishmentId, cityId; rate; baseAmount; amount; status; index (franchiseeId, createdAt) |
| `checkout_sessions` | ownerId FK; establishmentId, cityId; intent; catalogItemId FK; replacesSubscriptionId FK; amount; asaasCustomerId (nullable, audit only); asaasCheckoutId unique (nullable until the API responds); checkoutUrl; status; splitSnapshot jsonb; expiresAt; fulfilledAt; failureReason; **partial unique on (establishmentId, intent, COALESCE(catalogItemId, sentinel)) WHERE status IN ('PENDING','PAID')**; index (status, expiresAt); soft delete |
| `asaas_customers` | ownerId unique; asaasCustomerId unique |
| `service_purchases` | establishmentId, catalogItemId; price; billingType; status; asaasPaymentId unique |
| `webhook_events` | **asaasEventId unique** (idempotency); eventType; payload jsonb; status; attempts; error |

## Entities — marketing / assistant
| Table | Key fields / constraints |
|---|---|
| `agents` | key unique; displayName/description/icon; sortOrder; isActive; soft delete |
| `agent_versions` | **unique (agentId, version)** — immutable; instructions; interviewPolicy jsonb; outputSchema jsonb; isActive |
| `global_instructions` | version unique; content; isActive |
| `brand_profiles` | franchiseeId unique; palette jsonb; brandName |
| `campaigns` | franchiseeId, agentId, agentVersionId; title/concept; status DRAFT\|GENERATED; soft delete |
| `onboarding_sessions` | franchiseeId, agentId, agentVersionId, campaignId; answers jsonb; pendingQuestion jsonb; directInstruction; status |
| `usage_quota` | **unique (franchiseeId, periodYm)**; aiCallsCount |
| `posts` / `post_versions` / `post_images` | post type FEED\|STORIES\|REELS, payload jsonb, imageStatus; versioned payloads; images with aspectRatio + variationIndex; posts soft-deleted |
| `messaging_channels` | **cityId unique** (one channel per city); provider; externalId unique; credentials jsonb; soft delete |
| `assistant_conversations` / `assistant_messages` | conversation per (channelId, senderRef), status ACTIVE\|EXPIRED; message role USER\|ASSISTANT, text, suggestedEstablishmentIds jsonb, isFallback, providerMessageId partial unique |

## Enums (33)
| Enum | Schema | Values |
|---|---|---|
| `user_role` | identity | SUPER_ADMIN, FRANCHISEE, ESTABLISHMENT_OWNER |
| `auth_provider` | identity | LOCAL, GOOGLE |
| `establishment_category` | establishment | **legacy** — RESTAURANT, BEAUTY, HEALTH, FASHION, SERVICES, OTHER (superseded by relational taxonomy, still present) |
| `establishment_classification_source` | establishment | OWNER, CURATION |
| `taxonomy_synonym_kind` | establishment | CATEGORY, ATTRIBUTE |
| `semantic_profile_confidence` | establishment | LOW, MEDIUM, HIGH |
| `semantic_profile_source` | establishment | AI, OWNER |
| `establishment_attribute_source` | establishment | OWNER, AI |
| `embedding_index_status` | establishment | PENDING, INDEXED, STALE, FAILED |
| `review_report_reason` | establishment | OFFENSIVE, FAKE_OR_SPAM, NOT_A_CUSTOMER, OTHER |
| `review_report_status` | establishment | PENDING, ACCEPTED, REJECTED |
| `catalog_item_type` | billing | MODULE, SERVICE |
| `subscription_kind` | billing | BASE, MODULE |
| `subscription_status` | billing | ACTIVE, GRACE, SUSPENDED, CANCELED |
| `billing_type` | billing | CREDIT_CARD, PIX |
| `invoice_status` | billing | PENDING, CONFIRMED, RECEIVED, OVERDUE, REFUNDED, CANCELED |
| `commission_status` | billing | PENDING, SETTLED, REVERSED |
| `checkout_intent` | billing | BASE_SUBSCRIPTION, MODULE, SERVICE, PAYMENT_METHOD_CHANGE |
| `checkout_session_status` | billing | PENDING, PAID, FULFILLED, CANCELED, EXPIRED, FAILED |
| `service_purchase_status` | billing | PENDING_PAYMENT, PAID, CANCELED |
| `webhook_event_status` | billing | RECEIVED, PROCESSED, FAILED |
| `campaign_status` | marketing | DRAFT, GENERATED |
| `onboarding_session_status` | marketing | IN_PROGRESS, READY, CONFIRMED, ABANDONED |
| `post_type` | marketing | FEED, STORIES, REELS |
| `image_status` | marketing | PENDING, READY, FAILED |
| `messaging_channel_provider` | assistant | LOCAL_TEST, META_CLOUD, EVOLUTION, OTHER |
| `assistant_conversation_status` | assistant | ACTIVE, EXPIRED |
| `assistant_message_role` | assistant | USER, ASSISTANT |

Plus a derived (non-PG) `BillingDisplayStatus` adding **TRIAL** and **AWAITING_PRICING** on top of the subscription statuses.

## Value Objects & domain services
| Name | Module | Rule |
|---|---|---|
| `Email` | auth | trim, lowercase, ≤255, email format |
| `CityName`, `CitySlug`, `CityHostname`, `BrazilianStateCode` | cities | name 1–255; slug `[a-z0-9-]` 2–64; hostname valid domain 3–255 or null; 27 UFs |
| `FranchiseeName`, `BrazilianPhone`, `CommissionRate`, `AsaasWalletId` | franchisees | name 2–255; phone 10–11 digits normalized; rate 0–100 max 2 decimals; wallet is a UUID |
| `EstablishmentSlug`, `EstablishmentCategory`, `EstablishmentAddress`, `BusinessHoursValue` | establishments | slug 2–120 kebab; legacy enum; CEP 8 digits + street/number/neighborhood required + lat [-90,90] / lng [-180,180]; hours HH:mm, open<close, no overlap, `isOpenAt` half-open `[open, close)` |
| `ReviewRating` | reviews | integer 1–5 |
| `Money` | billing | BRL cents, 0–99,999,999, max 2 decimals (`fromDecimalBrlStrict` at DTO boundary; domain rounds half-up) |
| `CompletenessService`, `SlugGeneratorService` | establishments | computes `isComplete` (never user-set); slug from name + uniquifier |
| `BillingStatusService`, `BillingEligibilityService`, `BillingSplitService`, `CommissionSplitService`, `ModuleContractEligibilityService` | billing | derived status, eligibility window, split payloads, effective commission, add-on gating |
| `CityTaxonomyScopeService`, `TaxonomyHierarchyService`, `EstablishmentClassificationService`, `SemanticTextService`, `SearchRankingService` | discovery | scope rules, cycle detection, classification validation, hashes + canonical text, ranking |
| `ConversationIntentService`, `SenderRefHasher`, `buildProfileUrl` | guide-assistant | new/refine intent, salted sender hash, city profile URL |

## Business Rules & Invariants

### Identity, tenancy, access
| ID | Rule | Enforced in |
|---|---|---|
| BR-01 | User email unique; single role per user | `users` unique index + auth use cases |
| BR-02 | New local users must change temporary password | seed, create-franchisee, change-password use case |
| BR-03 | Login lockout: 5 failures → 15 min (configurable; Redis, memory fallback) | `infra/redis/login-lock.service.ts` |
| BR-04 | City unique (name+UF); slug required unique global; hostname optional unique global | DB indexes + city use cases |
| BR-05 | Establishment slug unique per city; access scoped owner + city context | unique index + `CityContextGuard` (hostname → cookie) |
| BR-06 | Google owner: role ESTABLISHMENT_OWNER, no password, `mustChangePassword=false`; email bound to another role → role conflict | `user.entity.ts` (`createGoogleOwner`), google-login use case |
| BR-07 | Owner profile complete ⇔ phone present | `establishment-owner.entity.ts` (`PROFILE_PHONE_REQUIRED`) |
| BR-08 | API rate-limited (60/min) and JWT-protected by default; `@Public` opts out | global Throttler → JWT → Roles guards |

### Completeness & public showcase
| ID | Rule | Enforced in |
|---|---|---|
| BR-10 | Complete = name + leaf category + address (CEP, street, number, neighborhood) + phone | `establishments/domain/completeness.service.ts` |
| BR-11 | `isComplete` computed, never user-set; missing sections `identity`/`profile`/`hours-contact`; resume hint prioritizes `profile` | same |
| BR-12 | Slug: NFD → strip accents → lowercase → non-alnum to `-`, 2–120 chars, uniquified `-2`…`-9999` truncating the base | `slug-generator.service.ts` |
| BR-13 | Public listing **always** requires active + complete + not deleted | `drizzle-establishment.repository.ts` (`listPublicByCity`) |
| BR-14 | Billing gate (optional): `billing_eligible=true` AND (`billing_eligible_until IS NULL` OR `> now()`) | establishment + semantic-index repositories — **`BILLING_VITRINE_GATE_ENABLED` defaults to `false`, so delinquency does not unpublish today** |
| BR-15 | Derived eligibility: active + complete AND status ∈ {TRIAL, AWAITING_PRICING, ACTIVE, GRACE}, or CANCELED while `paidUntil` not passed (UTC-day) | `billing-status.service.ts` (`isVitrineEligible`, `VITRINE_ELIGIBILITY_SQL_FRAGMENT`) |

### Billing lifecycle
| ID | Rule | Enforced in |
|---|---|---|
| BR-20 | No subscription row → `TRIAL` while within `createdAt + BILLING_TRIAL_DAYS` (15) | `billing-status.service.ts` |
| BR-21 | Post-trial, no subscription, city **unpriced** → `AWAITING_PRICING` (still published) | same |
| BR-22 | Post-trial, no subscription, city **priced** → `SUSPENDED` (unpublished) | same |
| BR-23 | Overdue BASE payment → `GRACE` until `dueDate + BILLING_GRACE_DAYS` (10); MODULE ignored, CANCELED ignored | `payment-overdue.handler.ts` + `subscription.entity.ts` |
| BR-24 | Confirmed payment → `ACTIVE`, clears `graceEndsAt`, advances `paidUntil`/`nextDueDate`; no-op when CANCELED | `subscription.entity.ts` |
| BR-25 | Cancellation stores `paidUntil` + `canceledAt`; listing stays published until then | `subscription.entity.ts` + BR-15 |
| BR-26 | Eligibility windows: TRIAL→`createdAt+trial`; ACTIVE/AWAITING_PRICING→no expiry; GRACE→`endOfUtcDay(graceEndsAt)`; SUSPENDED→ineligible; CANCELED→`endOfUtcDay(paidUntil)` or ineligible without it | `billing-eligibility.service.ts` |
| BR-27 | Modules contractable only in TRIAL, ACTIVE, GRACE | `module-contract-eligibility.service.ts` |
| BR-28 | Catalog item contractable only while active | `catalog-item.entity.ts` |
| BR-29 | Split only when the franchisee has a wallet; empty split **omits the key**, never `[]`/`null` | `billing-split.service.ts` |
| BR-30 | Commission from the **effective** split (`totalValue`) on the paid charge; fallback `(base × rate)/100` | `commission-split.service.ts` |
| BR-31 | City price change applies only to new contracts (grandfathering) | `city-price.entity.ts` |
| BR-32 | Checkout transitions: PAID only from PENDING; FULFILLED from PENDING or PAID (tolerates event race); EXPIRED only from PENDING — a paid session never expires, though it can be canceled | `checkout-session.entity.ts` |
| BR-33 | One open session per (establishment, intent, item) | partial unique index |
| BR-34 | Webhooks idempotent by `asaas_event_id`; fulfillment idempotent in 3 layers (session already FULFILLED, local object already exists, `markFulfilled` no-op) | `webhook_events` + fulfillment use case |
| BR-35 | Price always from `checkout_sessions.amount`, never from the webhook payload | fulfillment use case |
| BR-36 | Subscription born **only** from `SUBSCRIPTION_CREATED`; one-off purchase **only** from `PAYMENT_CREATED` (`INTENTS_BY_TRIGGER`) | fulfillment use case |
| BR-37 | Session never left orphaned in `PENDING` — any creation failure marks `FAILED` and rethrows | `create-checkout-session.use-case.ts` |

### Taxonomy, enrichment, semantic search
| ID | Rule | Enforced in |
|---|---|---|
| BR-40 | Root category must exist in the city's effective tree; subcategory mandatory when the root has children and must be a direct child | `establishment-classification.service.ts` |
| BR-41 | Attributes deduplicated and permitted for the leaf category | same (`ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED`) |
| BR-42 | Global taxonomy (`cityId IS NULL`) read-only from a city scope; local items editable only by their own city | `city-taxonomy-scope.service.ts` |
| BR-43 | Local parent from another city forbidden; global parent allowed | same (`assertParentScope`) |
| BR-44 | Category↔attribute link with both sides global is forbidden | same (`assertLinkScope`) |
| BR-45 | Activation is **opt-out** — no row means active | `city_taxonomy_activations` |
| BR-46 | Category hierarchy must stay acyclic | `taxonomy-hierarchy.service.ts` |
| BR-47 | `sourceHash` = SHA256 of normalized (name, description, category/subcategory slugs); re-enrichment only when it changes | `semantic-text.service.ts` |
| BR-48 | `contentHash` = SHA256 of canonical text; re-embedding only when it changes (skip reason `UNCHANGED`) | same + `index-establishment.use-case.ts` |
| BR-49 | **Human wins:** enrichment and indexing skip any profile with `source=OWNER` (skip reason `OWNER_PROFILE`) | `enrich-establishment-profile.use-case.ts`, `index-establishment.use-case.ts` |
| BR-50 | AI attributes inserted `onConflictDoNothing`; never overwrite OWNER | `syncAiAttributes` |
| BR-51 | Curation correction sets `source=OWNER` + confidence HIGH, drops AI attributes, and does not overwrite the category when `category_source=OWNER` | `drizzle-curation.repository.ts` |
| BR-52 | Poor input (no description, no category, name ≤3) forces `confidence=LOW` | `enrich-establishment-profile.use-case.ts` |
| BR-53 | Search candidates require `status=INDEXED` + same city + active + complete (+ billing gate when enabled) | `drizzle-semantic-index.repository.ts` |
| BR-54 | Nothing above the threshold → `DISCOVERY_NO_RELEVANT_RESULTS` (honest empty answer, never invented) | `search-establishments.use-case.ts` |
| BR-55 | Reindex enqueued (status STALE) whenever `sourceHash` changed | `semantic-index-trigger.service.ts` |

### Reviews & marketing
| ID | Rule | Enforced in |
|---|---|---|
| BR-60 | Rating integer 1–5; reply 1–1000 chars; at most one reply per review | `establishment-review.entity.ts` + CHECK |
| BR-61 | One PENDING report per review | partial unique index |
| BR-70 | Monthly AI quota per franchisee (`MARKETING_MONTHLY_QUOTA`, 200) | `usage_quota` + quota service |
| BR-71 | Agent versions immutable — new behaviour means a new version | unique (agentId, version) |
| BR-72 | AI output validated against the agent's zod schema before persisting | marketing use cases |
| BR-73 | Text synchronous, images queued with polling | marketing use cases + BullMQ |

### Conversational guide (`guide-assistant`)
| ID | Rule | Enforced in |
|---|---|---|
| BR-80 | A message resolves a city (by slug in the test console, or by channel `externalId`) that must exist and be active | `resolve-city-for-channel.use-case.ts` (`GUIDE_ASSISTANT_CITY_NOT_FOUND`, `GUIDE_ASSISTANT_CITY_INACTIVE`) |
| BR-81 | Intent is `REFINE` only when a previous query exists, message ≤ 80 chars and matches a refine marker ("outro", "mais", "tem algum outro"…); else `NEW_QUERY`. REFINE reuses the previous query and excludes already-suggested ids | `conversation-intent.service.ts` |
| BR-82 | Search reuses discovery's eligibility + weighted ranking (city + active + complete + INDEXED, similarity ≥ threshold) via `DiscoverySearchFacade` — no separate relevance rule | `discovery-semantic-search.adapter.ts` |
| BR-83 | No candidates → honest fallback offering the city's non-empty categories + showcase link, never invented results (`isFallback=true`) | `deterministic-assistant-responder.ts` |
| BR-84 | Per-sender rate limit over a 60s window; sender identity stored only as a salted hash | `handle-incoming-message.use-case.ts` + `sender-ref.hasher.ts` (`GUIDE_ASSISTANT_RATE_LIMITED`) |
| BR-85 | Inbound idempotency by `providerMessageId`: a repeat replays the stored reply | `handle-incoming-message.use-case.ts` (`GUIDE_ASSISTANT_MESSAGE_DUPLICATED`) |
| BR-86 | Short memory: last 10 turns, previous query and suggested ids in a TTL'd store (`redis`\|`memory`) | `conversation-state.ts` + `conversation-store.port.ts` |
| BR-87 | The responder is deterministic today (formats the ranked list), behind `AssistantResponderPort` — the seam for a future LLM responder | `deterministic-assistant-responder.ts` |

## Semantic ranking algorithm
`discovery/domain/search-ranking.service.ts`. Two-stage: pgvector retrieves candidates by **pure cosine distance** (a composite/inverted `ORDER BY` would defeat HNSW), then scoring happens in memory so weights are env-tunable.

```
score = similarity × 0.5 + rating × 0.2 + proximity × 0.2 + openNow × 0.1
```

| Signal | Formula | In score? |
|---|---|---|
| similarity | cosine similarity from pgvector | yes |
| rating | `(averageRating ?? 0) / 5` | yes |
| proximity | `max(0, 1 − distance/10000)`, Haversine (R=6,371,000 m), **fixed 10 km radius**; 0 without origin/coords | yes |
| openNow | `1` when `BusinessHoursValue.isOpenAt(reference)`, else `0` | yes |
| completeness | `1` when `isComplete` | **no — tiebreaker only** |

Pipeline: embed trimmed query → fetch candidates → drop `similarity < SEMANTIC_SEARCH_MIN_SIMILARITY` (0.35) → optional `openNowFilter` keeps only `openNow === 1` → score → sort → slice (default 10, max 50). Ties break by rating → proximity → completeness → establishmentId. Candidate limit 50 (max 200). Optional SQL filters: `minRating`, `origin` with `ST_DWithin(radiusMeters)`, `attributeSlugs`.

**Calibration guidance (task 025):** fix recall gaps by widening synonyms in `seed-taxonomy.ts` first; never drop the threshold below `0.30`. Gold set: `backend/test/discovery-gold/questions.json` (50 colloquial questions over the 6 root categories), run via `npm --prefix backend run discovery:gold`.

## Error handling convention
Failures cross layers as **reason codes** (`*-reason-codes.ts` per module), mapped to HTTP in controllers — no domain exceptions leaking. Counts: billing 35, discovery 14, establishments 9, franchisees 9, marketing 12, guide-assistant 6, reviews 5, auth 5, media 5, cities 4, establishment-owners 2, city-context 2 (**108 total across 12 files**). Invalid domain transitions return a discriminated `{ ok: false; reason }` rather than throwing — the project has **no** `DomainError` base or dedicated filter.
