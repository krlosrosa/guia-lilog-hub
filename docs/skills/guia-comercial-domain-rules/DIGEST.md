<!-- ~tokens: 1400 -->
# guia-comercial-domain-rules DIGEST
<!-- updated:2026-08-15 -->

**7 PG schemas / 39 tables / 33 enums / 18 soft-deleted / 108 reason codes.** Schemas in `backend/src/core/database/schema/` (25 files), migrations 0000–0021. ⚠️ `search_path` omits **`marketing`** and **`assistant`**. The `assistant` tables now back the live `guide-assistant` module (task 024).

## Tables (key constraints only)
`identity.users` | email uniq, passwordHash nullable, authProvider LOCAL\|GOOGLE, externalId partial-uniq, role, mustChangePassword=true, soft del
`geo.cities` | uniq(lower(name),upper(UF)), slug uniq global, hostname uniq partial, country='Brasil', soft del
`franchise.franchisees` | userId 1:1, commissionRate numeric(5,2), **asaasWalletId uniq**, soft del
`franchise.franchisee_cities` | uniq(franchiseeId,cityId)
`establishment.establishment_owners` | userId 1:1, phone nullable, soft del
`establishment.establishments` | uniq partial(cityId,lower(slug)); `category` legacy enum + `category_id` FK + `category_source`; address; `location geography(Point,4326)`; businessHours jsonb; isComplete/isActive; `billing_status`/`billing_eligible`/`billing_eligible_until`/`billing_status_source`; **partial idx `establishments_vitrine_idx`** WHERE active AND complete AND billingEligible AND not deleted; soft del
`establishment.establishment_photos` | uniq(establishmentId,sortOrder)
`establishment.establishment_reviews` | rating CHECK 1–5, comment ≤1000, anonymous author, replyText/repliedAt, idx(estId,createdAt DESC)+(estId,rating), soft del
`establishment.establishment_review_reports` | **partial uniq reviewId WHERE status='PENDING' AND not deleted**
`establishment.categories` | `parent_id` (**no FK**), `city_id` **nullable=global**, partial uniq per scope, soft del
`establishment.attributes` | same scoping, soft del
`establishment.taxonomy_synonyms` | kind CATEGORY\|ATTRIBUTE, `target_id` **polymorphic no FK**, partial uniq per scope, soft del
`establishment.city_taxonomy_activations` | PK(cityId,targetKind,targetId), **opt-out: no row = active**
`establishment.category_attributes` | PK(categoryId,attributeId), `created_at` only (replaced wholesale by PUT)
`establishment.establishment_semantic_profiles` | PK estId 1:1, `source_hash` char(64), services/specialties/keywords jsonb, suggestedCategoryId, confidence, **`source` AI\|OWNER**, model
`establishment.establishment_embeddings` | PK estId, `content_hash` char(64), **`embedding vector(1536)`**, dimensions, status, **HNSW `vector_cosine_ops`**
`establishment.establishment_attributes` | PK(estId,attrId), **`source` OWNER\|AI**
`billing.city_prices` | cityId uniq, soft del
`billing.catalog_items` | type MODULE\|SERVICE, name ≥2, soft del
`billing.subscriptions` | kind BASE\|MODULE, catalogItemId null for BASE, asaasSubscriptionId uniq, cardBrand/cardLast4, nextDueDate/graceEndsAt/paidUntil, **partial uniq BASE per est WHERE status<>CANCELED**, **partial uniq(est,item) MODULE**, soft del
`billing.invoices` | asaasPaymentId uniq, subscriptionId\|servicePurchaseId, idx(estId,dueDate)
`billing.commissions` | **invoiceId uniq 1:1**, rate/baseAmount/amount, idx(franchiseeId,createdAt)
`billing.checkout_sessions` | intent, asaasCheckoutId uniq (nullable until API responds), splitSnapshot jsonb, expiresAt, **partial uniq(est,intent,COALESCE(item,sentinel)) WHERE status IN(PENDING,PAID)**, idx(status,expiresAt), soft del
`billing.asaas_customers` | ownerId uniq, asaasCustomerId uniq
`billing.service_purchases` | asaasPaymentId uniq
`billing.webhook_events` | **asaasEventId uniq** (idempotency), attempts
`marketing.agents` | key uniq, soft del · `agent_versions` **uniq(agentId,version) immutable** · `global_instructions` version uniq · `brand_profiles` franchiseeId uniq · `campaigns` soft del · `onboarding_sessions` answers/pendingQuestion jsonb · `usage_quota` **uniq(franchiseeId,periodYm)** · `posts`/`post_versions`/`post_images`
`assistant.messaging_channels` | **cityId uniq**, provider, externalId uniq, soft del · `assistant_conversations` (channelId,senderRef) · `assistant_messages` role, suggestedEstablishmentIds jsonb, providerMessageId partial uniq

## Enums (33)
user_role SUPER_ADMIN\|FRANCHISEE\|ESTABLISHMENT_OWNER · auth_provider LOCAL\|GOOGLE · establishment_category **legacy** RESTAURANT\|BEAUTY\|HEALTH\|FASHION\|SERVICES\|OTHER · establishment_classification_source OWNER\|CURATION · taxonomy_synonym_kind CATEGORY\|ATTRIBUTE · semantic_profile_confidence LOW\|MEDIUM\|HIGH · semantic_profile_source AI\|OWNER · establishment_attribute_source OWNER\|AI · embedding_index_status PENDING\|INDEXED\|STALE\|FAILED · review_report_reason OFFENSIVE\|FAKE_OR_SPAM\|NOT_A_CUSTOMER\|OTHER · review_report_status PENDING\|ACCEPTED\|REJECTED · catalog_item_type MODULE\|SERVICE · subscription_kind BASE\|MODULE · subscription_status ACTIVE\|GRACE\|SUSPENDED\|CANCELED · billing_type CREDIT_CARD\|PIX · invoice_status PENDING\|CONFIRMED\|RECEIVED\|OVERDUE\|REFUNDED\|CANCELED · commission_status PENDING\|SETTLED\|REVERSED · checkout_intent BASE_SUBSCRIPTION\|MODULE\|SERVICE\|PAYMENT_METHOD_CHANGE · checkout_session_status PENDING\|PAID\|FULFILLED\|CANCELED\|EXPIRED\|FAILED · service_purchase_status PENDING_PAYMENT\|PAID\|CANCELED · webhook_event_status RECEIVED\|PROCESSED\|FAILED · campaign_status DRAFT\|GENERATED · onboarding_session_status IN_PROGRESS\|READY\|CONFIRMED\|ABANDONED · post_type FEED\|STORIES\|REELS · image_status PENDING\|READY\|FAILED · messaging_channel_provider LOCAL_TEST\|META_CLOUD\|EVOLUTION\|OTHER · assistant_conversation_status ACTIVE\|EXPIRED · assistant_message_role USER\|ASSISTANT. Derived (non-PG) `BillingDisplayStatus` adds **TRIAL** + **AWAITING_PRICING**.

## VOs
Email (lower ≤255) · CityName 1–255 · CitySlug `[a-z0-9-]` 2–64 · CityHostname domain\|null · BrazilianStateCode 27 UFs · FranchiseeName 2–255 · BrazilianPhone 10–11 digits · CommissionRate 0–100(2) · AsaasWalletId UUID · EstablishmentSlug 2–120 kebab · EstablishmentAddress CEP 8 + street/number/neighborhood + lat[-90,90]/lng[-180,180] · BusinessHoursValue HH:mm, open<close, no overlap, `isOpenAt` half-open `[open,close)` · ReviewRating int 1–5 · Money BRL cents 0–99,999,999 max 2dp

## Rules
BR-01 email uniq, single role · BR-02 temp password must change · BR-03 lockout 5/15min · BR-04 city uniq name+UF, slug/hostname uniq · BR-05 slug uniq per city + `CityContextGuard` · BR-06 Google owner no password, role conflict on reuse · BR-07 owner complete ⇔ phone · BR-08 60/min + JWT default
BR-10 complete = name+leaf category+address(CEP,street,number,neighborhood)+phone · BR-11 `isComplete` computed; sections identity/profile/hours-contact · BR-12 slug NFD→kebab 2–120, uniquify -2…-9999 · BR-13 public **always** active+complete+not deleted · BR-14 billing gate `billing_eligible` + window — **`BILLING_VITRINE_GATE_ENABLED=false` today, delinquency does NOT unpublish** · BR-15 derived eligibility: active+complete AND {TRIAL,AWAITING_PRICING,ACTIVE,GRACE} or CANCELED within `paidUntil` (UTC day)
BR-20 no row → TRIAL within `createdAt+15d` · BR-21 post-trial unpriced → AWAITING_PRICING (published) · BR-22 post-trial priced → SUSPENDED · BR-23 overdue BASE → GRACE `dueDate+10d` · BR-24 confirmed → ACTIVE, clears grace, advances paidUntil · BR-25 cancel keeps published until paidUntil · BR-26 windows TRIAL/ACTIVE/GRACE/SUSPENDED/CANCELED self-expiring · BR-27 modules only TRIAL/ACTIVE/GRACE · BR-28 catalog item must be active · BR-29 split only with wallet; empty **omits key** · BR-30 commission from effective `totalValue`, fallback (base×rate)/100 · BR-31 price change grandfathers · BR-32 PAID←PENDING; FULFILLED←PENDING\|PAID; EXPIRED←PENDING only · BR-33 one open session per (est,intent,item) · BR-34 idempotent by asaasEventId + 3-layer fulfillment · BR-35 price always from session amount, never webhook · BR-36 sub only from SUBSCRIPTION_CREATED, purchase only from PAYMENT_CREATED · BR-37 no orphan PENDING — failure marks FAILED and rethrows
BR-40 root in city tree, subcategory required when root has children, must be direct child · BR-41 attributes dedup + allowed for leaf · BR-42 global read-only from city scope · BR-43 cross-city local parent forbidden, global allowed · BR-44 both-global link forbidden · BR-45 activation **opt-out** · BR-46 hierarchy acyclic · BR-47 `sourceHash` SHA256(name,description,category slugs) gates enrichment · BR-48 `contentHash` SHA256(canonical text) gates embedding · BR-49 **`source=OWNER` skips enrichment AND indexing** · BR-50 AI attrs `onConflictDoNothing` · BR-51 curation → OWNER+HIGH, drops AI attrs, keeps OWNER category · BR-52 poor input forces LOW · BR-53 candidates INDEXED+city+active+complete(+gate) · BR-54 below threshold → `DISCOVERY_NO_RELEVANT_RESULTS` · BR-55 sourceHash change → STALE + enqueue
BR-60 rating 1–5, reply 1–1000, one per review · BR-61 one PENDING report · BR-70 monthly AI quota 200 · BR-71 agent versions immutable · BR-72 AI output zod-validated · BR-73 text sync, images queued
BR-80 message resolves an existing active city (slug or channel externalId) · BR-81 intent REFINE only if prev query + ≤80 chars + marker; reuses query, excludes suggested; else NEW_QUERY · BR-82 search reuses discovery eligibility+ranking via `DiscoverySearchFacade` · BR-83 no candidates → honest fallback (non-empty categories + showcase link), never invented · BR-84 per-sender 60s rate limit; sender stored as salted hash · BR-85 idempotent by `providerMessageId` (replays stored reply) · BR-86 short memory: last 10 turns + prev query + suggested ids in TTL'd store (redis\|memory) · BR-87 deterministic responder behind `AssistantResponderPort` (LLM seam)

## Ranking (`search-ranking.service.ts`)
`score = similarity×0.5 + rating×0.2 + proximity×0.2 + openNow×0.1`. Two-stage: pgvector by pure cosine (preserves HNSW), rescored in memory. similarity=cosine · rating=(avg??0)/5 · proximity=max(0,1−dist/10000) Haversine **fixed 10km** · openNow=`isOpenAt` 0\|1 · **completeness = tiebreaker only, not in score**. Drop `similarity < 0.35`; optional openNowFilter keeps only 1; slice default 10 max 50; candidate limit 50 (max 200). Ties: rating→proximity→completeness→estId. Optional SQL filters minRating/origin `ST_DWithin`/attributeSlugs. **Calibrate by widening synonyms in `seed-taxonomy.ts` first; never drop threshold below 0.30.** Gold set `backend/test/discovery-gold/questions.json` via `npm --prefix backend run discovery:gold`.

## Errors
Reason codes per module: billing 35 · discovery 14 · establishments 9 · franchisees 9 · marketing 12 · guide-assistant 6 · reviews 5 · auth 5 · media 5 · cities 4 · establishment-owners 2 · city-context 2 (**108 across 12 files**). Invalid transitions return `{ok:false,reason}` — **no `DomainError` base or filter in the project**.
