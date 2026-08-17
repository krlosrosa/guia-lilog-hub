<!-- BEGIN:product-context-pack -->
# Product Context Pack
<!-- updated:2026-08-15 -->
<!-- generator: /gerar-product-context -->

## 1. Product Overview
Guia Comercial is a franchise-operated local business directory for Brazilian cities. A Super Admin (head office) registers cities and franchisees; each franchisee operates one or more cities and earns an automatic commission on local revenue. Establishment owners self-register with Google and build their listing through a progressive tab-based editor (identity, media, business profile with taxonomy and geolocation, hours and contact). Each city is reachable by its own hostname/subdomain, and a public PWA exposes the per-city showcase to anonymous residents.

Beyond the directory, the platform has three revenue and intelligence layers built on top:

- **Monetization** — monthly subscription per establishment (priced per city, 15-day trial), optional recurring modules and one-off services, all paid through Asaas hosted checkout with an automatic split to the local franchisee. Billing state is owned locally and reconciled from Asaas webhooks; delinquency removes the listing from the public showcase.
- **Semantic discovery** — a taxonomy layer (categories, subcategories, attributes, synonyms) that is global with per-city overrides, enriched by AI from each establishment's name/description/category, embedded with pgvector and queried by natural-language search with weighted ranking. Human corrections are protected from AI overwrite.
- **Marketing AI** — a catalog of configurable marketing agents that interview the franchisee, then generate campaign copy and images using the franchisee's brand palette.
- **Conversational guide** — a `guide-assistant` module that turns a natural-language message ("quero cortar o cabelo") into up to five eligible establishments in the sender's city, with short conversation memory for follow-ups ("tem algum outro?"), an honest fallback when nothing matches, per-sender rate limiting and idempotency. The messaging channel sits behind a port with a local test adapter (real WhatsApp still pending); a Super Admin test console drives it today.

Monorepo with three packages: `backend/` (NestJS REST API), `admin/` (Next.js management portal for all three roles), `pwa/` (Next.js public showcase).

## 2. Tech Stack
| Layer | Technology | Version |
|-------|-----------|---------|
| Runtime | Node.js | 22.x (types) |
| Backend framework | NestJS | 11.x |
| Language | TypeScript (strict) | 5.7 (backend) / 5.9 (admin) |
| ORM | Drizzle ORM + Drizzle Kit | 0.44 / 0.31 |
| Database | PostgreSQL + PostGIS (`geography(Point,4326)`) + pgvector (`vector(1536)`, HNSW) | external via `DATABASE_URL` (Neon) |
| Queue | BullMQ + `@nestjs/bullmq` (Redis-backed) | 6.x / 11.x |
| Cache / locks | Redis (ioredis) — login lockout, conversation state | 6.x |
| AuthN | Passport (local + JWT), bcrypt, google-auth-library | 0.7 / 6 / 11 |
| Validation | class-validator (API), Joi (env), zod (AI output, admin forms) | 0.15 / 18 / 4 |
| AI | `openai` SDK (text, embeddings, images), Higgsfield HTTP (images) | 7.4 |
| Admin frontend | Next.js App Router + React | 16.x / 19.x |
| Styling | Tailwind CSS 4 (`@theme`) + shadcn (Radix, CVA), lucide-react | 4.3 |
| Data fetching (admin) | TanStack Query + Server Actions (BFF) | 5.x |
| Maps | Leaflet + react-leaflet (OpenStreetMap) | 1.9 / 5 |
| Analytics | `@next/third-parties` (GA4) | 16.3 |
| PWA frontend | Next.js App Router (public showcase) | 16.x |
| Tests | Vitest 4, Supertest 7, Playwright + axe-core, Testing Library | — |
| Tooling | foreman (Procfile dev), lefthook, ESLint 9, Prettier | — |
| Containers | Docker Compose (UAT: apps on 8080 + one-shot `backend-migrate`) | — |

## 3. Domain Model
PostgreSQL is organized into **7 schemas** — `identity`, `geo`, `franchise`, `establishment`, `billing`, `marketing`, `assistant` — holding **39 tables** and **33 enums**. Schema files live in `backend/src/core/database/schema/` (25 files); migrations `0000`–`0021`.

> ⚠️ The connection pool sets a fixed `search_path` of `identity, geo, franchise, establishment, billing, public, estabelecimento` (`core/database/drizzle.service.ts`). It does **not** include `marketing` or `assistant` — access to those requires explicit qualification.

```mermaid
erDiagram
    USERS ||--o| FRANCHISEES : "1:1"
    USERS ||--o| ESTABLISHMENT_OWNERS : "1:1"
    FRANCHISEES ||--o{ FRANCHISEE_CITIES : operates
    CITIES ||--o{ FRANCHISEE_CITIES : "operated by"
    ESTABLISHMENT_OWNERS ||--o{ ESTABLISHMENTS : owns
    CITIES ||--o{ ESTABLISHMENTS : "located in"
    ESTABLISHMENTS ||--o{ ESTABLISHMENT_PHOTOS : gallery
    ESTABLISHMENTS ||--o{ ESTABLISHMENT_REVIEWS : "reviewed by"
    ESTABLISHMENT_REVIEWS ||--o{ REVIEW_REPORTS : "reported as"
    CATEGORIES ||--o{ ESTABLISHMENTS : classifies
    CATEGORIES ||--o{ CATEGORY_ATTRIBUTES : allows
    ATTRIBUTES ||--o{ CATEGORY_ATTRIBUTES : "allowed in"
    ESTABLISHMENTS ||--o| SEMANTIC_PROFILES : "enriched by"
    ESTABLISHMENTS ||--o| EMBEDDINGS : "indexed as"
    ESTABLISHMENTS ||--o{ ESTABLISHMENT_ATTRIBUTES : tagged
    ESTABLISHMENTS ||--o{ SUBSCRIPTIONS : billed
    CATALOG_ITEMS ||--o{ SUBSCRIPTIONS : "contracted as"
    SUBSCRIPTIONS ||--o{ INVOICES : generates
    INVOICES ||--o| COMMISSIONS : "pays out"
    FRANCHISEES ||--o{ COMMISSIONS : earns
    CITIES ||--o| MESSAGING_CHANNELS : "reachable via"
    MESSAGING_CHANNELS ||--o{ CONVERSATIONS : hosts
    CONVERSATIONS ||--o{ ASSISTANT_MESSAGES : contains
```

### Entities — core directory
| Table (schema) | Key fields | Notes |
|---|---|---|
| `users` (identity) | email uniq, passwordHash, authProvider, externalId (partial uniq), role, mustChangePassword | 3 roles; soft delete |
| `cities` (geo) | name+UF uniq, slug uniq global, hostname uniq optional, country, isActive | Tenant key for every city-scoped flow |
| `franchisees` (franchise) | userId 1:1, name, phone, commissionRate numeric(5,2), asaasWalletId uniq | Wallet enables the payment split |
| `franchisee_cities` (franchise) | (franchiseeId, cityId) uniq | N:N link |
| `establishment_owners` (establishment) | userId 1:1, name, phone, isActive | Provisioned by Google sign-in |
| `establishments` (establishment) | ownerId, cityId, name, slug uniq per city, description, `category` (legacy enum) + `category_id` + `category_source`, address, `location geography(Point,4326)`, coverPhotoKey, logoKey, businessHours jsonb, contact, isComplete, isActive, `billing_status`, `billing_eligible`, `billing_eligible_until` | Central aggregate; partial index `establishments_vitrine_idx` backs the public showcase |
| `establishment_photos` (establishment) | establishmentId, storageKey, (establishmentId, sortOrder) uniq | Gallery |
| `establishment_reviews` (establishment) | rating smallint CHECK 1–5, comment, denormalized author, replyText/repliedAt | One reply per review, enforced by columns |
| `establishment_review_reports` (establishment) | reviewId, reason, status, partial uniq one PENDING per review | Awaiting Super Admin triage |

### Entities — taxonomy and semantic layer
| Table (schema) | Key fields | Notes |
|---|---|---|
| `categories` (establishment) | parentId (hierarchy, no FK), cityId nullable, slug, legacyEnum, sortOrder | `cityId IS NULL` = global; otherwise city-local. Partial unique per scope |
| `attributes` (establishment) | cityId nullable, slug, name | Same global/local scoping |
| `taxonomy_synonyms` (establishment) | kind (CATEGORY\|ATTRIBUTE), targetId (polymorphic, no FK), cityId nullable, term | Popular search terms |
| `city_taxonomy_activations` (establishment) | PK (cityId, targetKind, targetId), isActive | **Opt-out**: absence of a row means active |
| `category_attributes` (establishment) | PK (categoryId, attributeId) | Which attributes a category permits |
| `establishment_semantic_profiles` (establishment) | PK establishmentId, sourceHash char(64), services/specialties/keywords jsonb, suggestedCategoryId, confidence, `source` (AI\|OWNER), model | 1:1; `source=OWNER` locks against AI overwrite |
| `establishment_embeddings` (establishment) | PK establishmentId, contentHash char(64), `embedding vector(1536)`, dimensions, status, failureReason | HNSW index with `vector_cosine_ops`; status PENDING/INDEXED/STALE/FAILED |
| `establishment_attributes` (establishment) | PK (establishmentId, attributeId), `source` (OWNER\|AI) | AI inserts are `onConflictDoNothing` — never overwrite OWNER |

### Entities — billing
| Table (schema) | Key fields | Notes |
|---|---|---|
| `city_prices` (billing) | cityId uniq, monthlyPrice | One base price per city; grandfathered on change |
| `catalog_items` (billing) | type (MODULE\|SERVICE), name, price, isActive | Global catalog of add-ons |
| `subscriptions` (billing) | establishmentId, kind (BASE\|MODULE), catalogItemId, status, billingType, contractedPrice, nextDueDate, graceEndsAt, paidUntil, asaasSubscriptionId uniq | Partial uniques prevent duplicate active BASE and duplicate MODULE per item |
| `invoices` (billing) | asaasPaymentId uniq, subscriptionId, servicePurchaseId, establishmentId, cityId, amount, status, dueDate, paidAt | Mirror of Asaas charges |
| `commissions` (billing) | invoiceId uniq 1:1, franchiseeId, rate, baseAmount, amount, status | Derived from the effective split on the paid charge |
| `checkout_sessions` (billing) | ownerId, intent, amount, asaasCheckoutId uniq, status, splitSnapshot jsonb, expiresAt | Partial unique blocks a second open session for the same intent |
| `asaas_customers` (billing) | ownerId uniq, asaasCustomerId uniq | One Asaas customer per owner |
| `service_purchases` (billing) | establishmentId, catalogItemId, price, status, asaasPaymentId uniq | One-off service |
| `webhook_events` (billing) | asaasEventId uniq, eventType, payload, status, attempts | Webhook idempotency ledger |

### Entities — marketing and assistant
| Table (schema) | Key fields | Notes |
|---|---|---|
| `agents` / `agent_versions` (marketing) | key uniq; (agentId, version) uniq, instructions, interviewPolicy, outputSchema jsonb | Agents configurable without redeploy; versions immutable |
| `global_instructions` (marketing) | version uniq, content, isActive | Cross-agent AI instructions |
| `brand_profiles` (marketing) | franchiseeId uniq, palette jsonb, brandName | Drives generated image palette |
| `campaigns` / `posts` / `post_versions` / `post_images` (marketing) | campaign → posts → versions/images; post type FEED/STORIES/REELS, imageStatus | Text sync, images async |
| `onboarding_sessions` (marketing) | answers jsonb, pendingQuestion jsonb, directInstruction, status | Adaptive AI interview |
| `usage_quota` (marketing) | (franchiseeId, periodYm) uniq, aiCallsCount | Monthly AI budget cap |
| `messaging_channels` (assistant) | cityId uniq, provider, externalId uniq, credentials jsonb | One channel per city; drives the `guide-assistant` module (task 024). Only the `LOCAL_TEST` provider is wired today |
| `assistant_conversations` / `assistant_messages` (assistant) | conversation per (channel, senderRef); message role, text, suggestedEstablishmentIds jsonb, providerMessageId partial uniq | Persisted turns of the conversational guide; `senderRef` is a salted hash, `providerMessageId` gives inbound idempotency |

### Value Objects & Enums
| Name | Type | Location | Values / rules |
|---|---|---|---|
| `user_role` | PG enum | identity | SUPER_ADMIN, FRANCHISEE, ESTABLISHMENT_OWNER |
| `auth_provider` | PG enum | identity | LOCAL, GOOGLE |
| `establishment_category` | PG enum (**legacy**) | establishment | RESTAURANT, BEAUTY, HEALTH, FASHION, SERVICES, OTHER — superseded by the relational taxonomy, still present |
| `establishment_classification_source` | PG enum | establishment | OWNER, CURATION |
| `semantic_profile_source` / `establishment_attribute_source` | PG enum | establishment | AI, OWNER — the human-correction lock |
| `embedding_index_status` | PG enum | establishment | PENDING, INDEXED, STALE, FAILED |
| `subscription_status` | PG enum | billing | ACTIVE, GRACE, SUSPENDED, CANCELED |
| `checkout_intent` | PG enum | billing | BASE_SUBSCRIPTION, MODULE, SERVICE, PAYMENT_METHOD_CHANGE |
| `checkout_session_status` | PG enum | billing | PENDING, PAID, FULFILLED, CANCELED, EXPIRED, FAILED |
| `invoice_status` / `commission_status` | PG enum | billing | PENDING/CONFIRMED/RECEIVED/OVERDUE/REFUNDED/CANCELED; PENDING/SETTLED/REVERSED |
| `messaging_channel_provider` | PG enum | assistant | LOCAL_TEST, META_CLOUD, EVOLUTION, OTHER |
| `Money` | VO | `modules/billing/domain/` | BRL cents, 0–99,999,999, max 2 decimals |
| `EstablishmentAddress` | VO | `modules/establishments/domain/` | 8-digit CEP, street/number/neighborhood required, lat/lng bounds |
| `BusinessHoursValue` | VO | `modules/establishments/domain/` | HH:mm, open<close, no overlap; `isOpenAt` half-open `[open, close)` — feeds search ranking |
| `EstablishmentSlug`, `CitySlug`, `CityHostname`, `BrazilianStateCode`, `BrazilianPhone`, `CommissionRate`, `AsaasWalletId`, `Email`, `ReviewRating` | VO | per module `domain/` | Normalization + bounds; 27 UFs; phone 10–11 digits; rate 0–100 |

**18 tables carry soft delete** (`deleted_at`): users, cities, franchisees, establishment_owners, establishments, categories, attributes, taxonomy_synonyms, establishment_reviews, establishment_review_reports, messaging_channels, city_prices, catalog_items, subscriptions, checkout_sessions, agents, campaigns, posts.

## 4. Business Rules & Invariants

### Identity, tenancy and access
| ID | Rule | Enforced in | Notes |
|---|---|---|---|
| BR-01 | User email unique; exactly one role per user | `users` unique index + auth use cases | — |
| BR-02 | New local users must change the temporary password | seed, create-franchisee, change-password use case | Temp password shown once to Super Admin |
| BR-03 | Login lockout after N failures for a TTL | `infra/redis/login-lock.service.ts` | `LOGIN_MAX_FAILURES` (5), `LOGIN_LOCK_TTL_SECONDS` (900) |
| BR-04 | City unique by (lower(name), upper(UF)); slug required and globally unique; hostname optional and globally unique | DB indexes + city use cases | Stakeholder decision, task 003 |
| BR-05 | Establishment slug unique per city; every owner request scoped to owner + city context | `establishments_city_slug_unique` + `CityContextGuard` | City resolved from hostname into a cookie |
| BR-06 | Google owner provisioning: role ESTABLISHMENT_OWNER, no password, `mustChangePassword=false` | `user.entity.ts` (`createGoogleOwner`) | Email already used by another role → role conflict |
| BR-07 | Owner profile complete ⇔ phone present | `establishment-owner.entity.ts` | Gates the establishments journey |
| BR-08 | API rate limited (60 req/min) and JWT-protected by default | global Throttler → JWT → Roles guards | `@Public` opts out; `THROTTLE_DISABLED` for load tests |

### Listing completeness and public showcase
| ID | Rule | Enforced in | Notes |
|---|---|---|---|
| BR-10 | Complete = name + leaf category + address (CEP, street, number, neighborhood) + phone | `establishments/domain/completeness.service.ts` | Recomputed on every identity/profile/contact/classification update |
| BR-11 | `isComplete` is computed, never user-set; missing sections reported as `identity` / `profile` / `hours-contact` | same | Drives the progress bar and resume hint |
| BR-12 | Slug generated from name (NFD → strip accents → kebab), 2–120 chars, uniquified with `-2`…`-9999` | `establishments/domain/slug-generator.service.ts` | — |
| BR-13 | Public listing always requires `isActive` AND `isComplete` AND not deleted | `drizzle-establishment.repository.ts` (`listPublicByCity`) | Applied unconditionally |
| BR-14 | Billing gate (optional): `billing_eligible=true` AND (`billing_eligible_until IS NULL` OR `> now()`) | `drizzle-establishment.repository.ts`, `drizzle-semantic-index.repository.ts` | **`BILLING_VITRINE_GATE_ENABLED` defaults to `false`** — the gate is off today |
| BR-15 | Derived display eligibility: active + complete AND status ∈ {TRIAL, AWAITING_PRICING, ACTIVE, GRACE}, or CANCELED while `paidUntil` has not passed (UTC-day comparison) | `billing/domain/services/billing-status.service.ts` (`isVitrineEligible`) | Single source of truth, documented as `VITRINE_ELIGIBILITY_SQL_FRAGMENT` |

### Billing lifecycle
| ID | Rule | Enforced in | Notes |
|---|---|---|---|
| BR-20 | With no subscription row, status is derived: `TRIAL` while within `createdAt + trialDays` | `billing-status.service.ts` | `BILLING_TRIAL_DAYS` (15) — trial needs no row |
| BR-21 | After trial, no subscription and no city price → `AWAITING_PRICING` (still published) | same | Head office has not priced the city yet |
| BR-22 | After trial, no subscription but city priced → `SUSPENDED` (unpublished) | same | — |
| BR-23 | Overdue BASE payment enters `GRACE` until `dueDate + graceDays` | `payment-overdue.handler.ts` + `subscription.entity.ts` (`enterGrace`) | `BILLING_GRACE_DAYS` (10); MODULE kind ignored |
| BR-24 | Confirmed payment returns to `ACTIVE`, clears `graceEndsAt`, advances `paidUntil`/`nextDueDate` | `subscription.entity.ts` (`confirmPayment`) | No-op when CANCELED |
| BR-25 | Cancellation keeps the listing published until `paidUntil` | `subscription.entity.ts` (`cancel`) + BR-15 | Paid period is honoured |
| BR-26 | Eligibility window materialized per status: TRIAL→`createdAt+trial`, ACTIVE/AWAITING_PRICING→no expiry, GRACE→`endOfUtcDay(graceEndsAt)`, SUSPENDED→ineligible, CANCELED→`endOfUtcDay(paidUntil)` | `billing-eligibility.service.ts` | Expiry is self-healing; the daily job only converges |
| BR-27 | Module add-ons contractable only in TRIAL, ACTIVE or GRACE | `module-contract-eligibility.service.ts` | AWAITING_PRICING and SUSPENDED blocked |
| BR-28 | Catalog item contractable only while `isActive` | `catalog-item.entity.ts` (`isContractable`) | — |
| BR-29 | Split applied only when the franchisee has a wallet; empty split is omitted, never sent as `[]`/`null` | `billing-split.service.ts` | Asaas disables split on an empty array |
| BR-30 | Commission uses the **effective** split from the paid charge (`totalValue`); falls back to `(base × rate)/100` when the payload carries none | `commission-split.service.ts` | Gateway is the source of truth |
| BR-31 | City price change applies only to new contracts (grandfathering) | `city-price.entity.ts` | — |
| BR-32 | Checkout transitions: PAID only from PENDING; FULFILLED from PENDING or PAID; EXPIRED only from PENDING | `checkout-session.entity.ts` | A paid session never expires |
| BR-33 | Only one open checkout session per (establishment, intent, item) | `checkout_sessions` partial unique | Prevents double charging |
| BR-34 | Asaas webhooks are idempotent by `asaas_event_id` | `webhook_events` unique + webhook use case | Ledger with attempt counter |

### Taxonomy, enrichment and semantic search
| ID | Rule | Enforced in | Notes |
|---|---|---|---|
| BR-40 | Root category must exist in the city's effective tree; subcategory mandatory when the root has children; subcategory must be a direct child | `discovery/domain/establishment-classification.service.ts` | Reasons: `ESTABLISHMENT_CATEGORY_NOT_IN_CITY`, `ESTABLISHMENT_SUBCATEGORY_REQUIRED` |
| BR-41 | Attributes deduplicated and each must be permitted for the leaf category | same | Reason: `ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED` |
| BR-42 | Global taxonomy (`cityId IS NULL`) is read-only from a city scope; local items editable only by their own city | `discovery/domain/city-taxonomy-scope.service.ts` | Reasons: `DISCOVERY_TAXONOMY_GLOBAL_READONLY`, `DISCOVERY_CITY_SCOPE_FORBIDDEN` |
| BR-43 | A local parent from another city is forbidden; a global parent is allowed | same (`assertParentScope`) | Cross-city hierarchy blocked |
| BR-44 | Category↔attribute link where both sides are global is forbidden | same (`assertLinkScope`) | Global wiring belongs to the global CRUD |
| BR-45 | Activation is **opt-out**: no row in `city_taxonomy_activations` means active | `city_taxonomy_activations` + city taxonomy use cases | No per-city seeding needed |
| BR-46 | Category hierarchy must stay acyclic | `discovery/domain/taxonomy-hierarchy.service.ts` (`wouldCreateCycle`) | Reason: `DISCOVERY_TAXONOMY_CYCLE` |
| BR-47 | `sourceHash` = SHA256 of normalized (name, description, category/subcategory slugs); re-enrichment only when it changes | `discovery/domain/semantic-text.service.ts` | Token economy is a requirement |
| BR-48 | `contentHash` = SHA256 of the canonical text; re-embedding only when it changes and status is INDEXED | same + `index-establishment.use-case.ts` | Skip reason `UNCHANGED` |
| BR-49 | **Human correction wins:** AI enrichment and indexing skip any establishment whose semantic profile is `source=OWNER` | `enrich-establishment-profile.use-case.ts`, `index-establishment.use-case.ts` | Skip reason `OWNER_PROFILE` |
| BR-50 | AI-generated attributes inserted with `onConflictDoNothing`; never overwrite an OWNER attribute | `enrich-establishment-profile.use-case.ts` (`syncAiAttributes`) | — |
| BR-51 | Curation correction sets profile `source=OWNER` + confidence HIGH and drops AI attributes; category is not overwritten when `category_source=OWNER` | `drizzle-curation.repository.ts` (`saveHumanCorrection`) | — |
| BR-52 | Poor input (no description, no category, name ≤ 3 chars) forces `confidence=LOW` regardless of AI output | `enrich-establishment-profile.use-case.ts` | — |
| BR-53 | Search candidates require embedding `status=INDEXED`, same city, active, complete (+ billing gate when enabled) | `drizzle-semantic-index.repository.ts` | Same eligibility rule as the showcase |
| BR-54 | Nothing above the similarity threshold → `DISCOVERY_NO_RELEVANT_RESULTS` (honest empty answer) | `search-establishments.use-case.ts` | No invented results |

**Semantic ranking algorithm** (`discovery/domain/search-ranking.service.ts`) — two-stage by design: pgvector retrieves candidates ordered by pure cosine distance (an inverted or composite `ORDER BY` would defeat the HNSW index), then ranking is recomputed in memory so weights are tunable without SQL.

```
score = similarity × 0.5  +  rating × 0.2  +  proximity × 0.2  +  openNow × 0.1
```

| Signal | Formula | In score? |
|---|---|---|
| similarity | cosine similarity from pgvector | yes |
| rating | `(averageRating ?? 0) / 5` | yes |
| proximity | `max(0, 1 − distance/10000)`, Haversine, fixed 10 km radius; 0 without origin or coordinates | yes |
| openNow | `1` when `BusinessHoursValue.isOpenAt(reference)`, else `0` | yes |
| completeness | `1` when `isComplete` | **no** — tiebreaker only |

Candidates below `SEMANTIC_SEARCH_MIN_SIMILARITY` (0.35) are dropped before scoring. Ties break by rating → proximity → completeness → establishmentId. All weights, the threshold and the candidate limit (50, max 200) are environment-tunable.

### Reviews
| ID | Rule | Enforced in | Notes |
|---|---|---|---|
| BR-60 | Rating is an integer 1–5; reply 1–1000 chars; at most one reply per review | `establishment-review.entity.ts` + CHECK constraint | Reply stored as columns, so no version history |
| BR-61 | Only one PENDING report per review | `establishment_review_reports` partial unique | Reason: `REVIEW_REPORT_ALREADY_PENDING` |

### Marketing
| ID | Rule | Enforced in | Notes |
|---|---|---|---|
| BR-70 | Monthly AI call quota per franchisee | `marketing/usage_quota` + quota service | `MARKETING_MONTHLY_QUOTA` (200); reason `MARKETING_QUOTA_EXCEEDED` |
| BR-71 | Agent versions are immutable; new behaviour means a new version | `(agentId, version)` unique | New agents ship without redeploy |
| BR-72 | AI output validated against the agent's zod schema before persisting | marketing use cases | Reason: `MARKETING_INVALID_AI_OUTPUT` |
| BR-73 | Text generated synchronously, images asynchronously via queue with polling | marketing use cases + BullMQ | Image latency absorbed by the worker |

### Conversational guide
| ID | Rule | Enforced in | Notes |
|---|---|---|---|
| BR-80 | A message resolves a city (by slug in the test console, or by channel external id) that must exist and be active | `resolve-city-for-channel.use-case.ts` | Reasons: `GUIDE_ASSISTANT_CITY_NOT_FOUND`, `GUIDE_ASSISTANT_CITY_INACTIVE` |
| BR-81 | Intent is `REFINE` only when a previous query exists, the message is ≤ 80 chars and matches a refine marker ("outro", "mais", "tem algum outro"…); otherwise `NEW_QUERY` | `conversation-intent.service.ts` | REFINE reuses the previous query and excludes already-suggested ids |
| BR-82 | Search reuses the same eligibility and weighted ranking as discovery (city + active + complete + INDEXED, similarity ≥ threshold) | `discovery-semantic-search.adapter.ts` + `DiscoverySearchFacade` | No separate relevance rule; single source of truth |
| BR-83 | No candidates → honest fallback that offers the city's available categories and the showcase link, never invented results | `deterministic-assistant-responder.ts` | `isFallback=true` |
| BR-84 | Per-sender rate limit over a 60s window; sender identity stored only as a salted hash | `handle-incoming-message.use-case.ts` + `sender-ref.hasher.ts` | `GUIDE_ASSISTANT_RATE_LIMIT_PER_MIN` (20); reason `GUIDE_ASSISTANT_RATE_LIMITED` |
| BR-85 | Inbound idempotency by `providerMessageId`: a repeat replays the stored reply | `handle-incoming-message.use-case.ts` | Reason `GUIDE_ASSISTANT_MESSAGE_DUPLICATED` |
| BR-86 | Short memory: last 10 turns, previous query and suggested ids kept in a TTL'd conversation store | `conversation-state.ts` + `conversation-store.port.ts` | `GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS` (1800); store `redis` \| `memory` |
| BR-87 | The responder is deterministic today (formats the ranked list), not a generative model | `deterministic-assistant-responder.ts` | Behind `AssistantResponderPort` — the seam for a future LLM responder |

**Reason codes** are the materialization of these rules — one enum file per module (`*-reason-codes.ts`): billing (35 codes), discovery (14), establishments (9), franchisees (9), marketing (12), guide-assistant (6), reviews (5), auth (5), media (5), cities (4), establishment-owners (2), city-context (2).

## 5. API Surface
Global prefix `/api`; the `v1` segment is written into controller paths (NestJS versioning is **not** enabled). Swagger at `/docs` in non-prod with Bearer auth. Helmet on. **`enableCors` is never called** even though `CORS_ORIGINS` is a required env var — the admin BFF calls the API server-to-server, so no browser origin needs it today.

**146 endpoints across 24 controllers.** Access counted by role (multi-role endpoints counted once per role): public 8, SUPER_ADMIN 77, FRANCHISEE 43, ESTABLISHMENT_OWNER 33, any authenticated 1.

### Auth and health
| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| GET | `/api/health/live` | HealthController | public | Liveness |
| POST | `/api/v1/auth/login` | AuthController | public | Local login → JWT (throttled, Passport local) |
| POST | `/api/v1/auth/google` | AuthController | public | Google ID token login / owner provisioning (throttled) |
| POST | `/api/v1/auth/logout` | AuthController | any authenticated | Stateless logout (204) |
| POST | `/api/v1/auth/change-password` | AuthController | SA, FR | Change own password |

### Cities
| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| GET / POST | `/api/v1/cities` | CitiesController | SA | List (paginated, filters) / create |
| PATCH | `/api/v1/cities/:id` | CitiesController | SA | Update city |
| PATCH | `/api/v1/cities/:id/status` | CitiesController | SA | Activate / deactivate |
| GET | `/api/v1/cities/public` | CitiesPublicController | public | Active cities |
| GET | `/api/v1/cities/by-hostname/:host` | CitiesPublicController | public | Resolve city from hostname |

### Franchisees
| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| GET / POST | `/api/v1/franchisees` | FranchiseesController | SA | List / create with temp password |
| GET / PATCH | `/api/v1/franchisees/:id` | FranchiseesController | SA | Detail / update |
| PATCH | `/api/v1/franchisees/:id/status` | FranchiseesController | SA | Toggle status |
| POST | `/api/v1/franchisees/:id/cities` | FranchiseesController | SA | Link city |
| PATCH / DELETE | `/api/v1/franchisees/:id/cities/:cityId` | FranchiseesController | SA | Swap / unlink city |
| GET | `/api/v1/franchisee/me` | FranchiseePortalController | FR | Own profile |
| GET / PUT | `/api/v1/franchisee/wallet` | FranchiseePortalController | FR | Read / set Asaas wallet |

### Establishment owners and establishments
`EstablishmentsController` is guarded by `CityContextGuard` in addition to roles.

| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| GET / PATCH | `/api/v1/establishment-owner/me` | EstablishmentOwnerPortalController | OW | Own profile / complete profile |
| GET / POST | `/api/v1/establishments` | EstablishmentsController | OW | List own (city-scoped) / create from name |
| GET | `/api/v1/establishments/:id` | EstablishmentsController | OW | Detail |
| GET | `/api/v1/establishments/:id/taxonomy` | EstablishmentsController | OW | Effective taxonomy options for the city |
| PATCH | `/api/v1/establishments/:id/identity` | EstablishmentsController | OW | Name, slug, description |
| PATCH | `/api/v1/establishments/:id/profile` | EstablishmentsController | OW | Category, attributes, address, geo |
| PATCH | `/api/v1/establishments/:id/hours` | EstablishmentsController | OW | Business hours |
| PATCH | `/api/v1/establishments/:id/contact` | EstablishmentsController | OW | Phone, WhatsApp, email, site |
| PATCH | `/api/v1/establishments/:id/status` | EstablishmentsController | OW | Activate / deactivate listing |
| POST | `/api/v1/establishments/:id/media/presign` | EstablishmentsController | OW | Presign upload |
| PUT / DELETE | `/api/v1/establishments/:id/media/cover` | EstablishmentsController | OW | Confirm / remove cover |
| PUT / DELETE | `/api/v1/establishments/:id/media/logo` | EstablishmentsController | OW | Confirm / remove logo |
| POST | `/api/v1/establishments/:id/photos` | EstablishmentsController | OW | Add gallery photo |
| DELETE | `/api/v1/establishments/:id/photos/:photoId` | EstablishmentsController | OW | Remove gallery photo |
| GET | `/api/v1/cities/:citySlug/establishments` | EstablishmentsPublicController | public | **Public showcase listing** |
| GET | `/api/v1/media/{*path}` | MediaUploadController | public | Serve media by storage key |
| PUT | `/api/v1/media/upload` | MediaUploadController | public | Upload via presign token |

### Reviews
`ReviewsController` is guarded by `CityContextGuard`.

| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | `/api/v1/establishments/:establishmentId/reviews` | OW | List reviews (filters, pagination) |
| GET | `/api/v1/establishments/:establishmentId/reviews/summary` | OW | Average, total, star distribution, unanswered |
| POST / PATCH / DELETE | `/api/v1/establishments/:establishmentId/reviews/:reviewId/reply` | OW | Create / edit / remove public reply |
| POST | `/api/v1/establishments/:establishmentId/reviews/:reviewId/report` | OW | Report a review for triage |

### Billing
`OwnerBillingController` is guarded by `CityContextGuard` and throttles checkout routes.

| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| POST | `/api/v1/billing/webhooks/asaas` | AsaasWebhookController | public (`AsaasWebhookGuard`) | Ingest Asaas events |
| GET | `/api/v1/billing/cities/prices` | BillingAdminController | SA | List monthly price per city |
| GET / PUT | `/api/v1/billing/cities/:cityId/price` | BillingAdminController | SA | Read / set city monthly price |
| GET | `/api/v1/billing/catalog` | BillingAdminController | SA, OW | List catalog items |
| POST | `/api/v1/billing/catalog` | BillingAdminController | SA | Create catalog item |
| PATCH | `/api/v1/billing/catalog/:id` | BillingAdminController | SA | Update catalog item |
| GET | `/api/v1/billing/pendencies/wallets` | BillingAdminController | SA | Franchisees missing a wallet |
| GET | `/api/v1/franchisee/commissions` | FranchiseeBillingController | FR | Commission statement |
| GET | `/api/v1/franchisee/commissions/summary` | FranchiseeBillingController | FR | Aggregated commission summary |
| GET | `/api/v1/franchisee/clients` | FranchiseeBillingController | FR | Clients in the franchisee's cities |
| GET | `/api/v1/billing/establishments/:id/overview` | OwnerBillingController | OW | Billing status overview |
| GET | `/api/v1/billing/establishments/:id/checkout-preview` | OwnerBillingController | OW | Quote before checkout |
| POST | `/api/v1/billing/establishments/:id/checkout-sessions` | OwnerBillingController | OW | Open hosted checkout (subscription / module / service) |
| POST | `/api/v1/billing/subscriptions/:id/checkout-sessions` | OwnerBillingController | OW | Hosted checkout to change payment method |
| GET | `/api/v1/billing/checkout-sessions/:id` | OwnerBillingController | OW | Poll checkout session status |
| DELETE | `/api/v1/billing/subscriptions/:id` | OwnerBillingController | OW | Cancel subscription |
| GET | `/api/v1/billing/establishments/:id/invoices` | OwnerBillingController | OW | Invoice history |

### Discovery — semantic index and search
| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| POST | `/api/v1/admin/discovery/index/backfill` | DiscoveryAdminController | SA | Batch (re)index establishments |
| GET | `/api/v1/admin/discovery/index/status` | DiscoveryAdminController | SA | Index health by status |
| POST | `/api/v1/admin/discovery/search` | DiscoveryAdminController | SA | **Natural-language search** — returns similarity, final score and per-signal breakdown |

### Discovery — taxonomy and curation
Three taxonomy surfaces share one endpoint shape over different scopes. Base paths:

- **Global (Super Admin):** `/api/v1/admin/discovery/taxonomy` — 13 endpoints
- **Per-city (Super Admin, any city):** `/api/v1/admin/discovery/cities/:cityId/taxonomy` — 17 endpoints
- **Per-city (Franchisee, own cities):** `/api/v1/franchisee/discovery/taxonomy` — 17 endpoints

| Method | Sub-path | Purpose |
|---|---|---|
| GET | `/overview` | Taxonomy metrics for the scope (city scopes only) |
| GET / POST | `/categories` | List / create category |
| PATCH / DELETE | `/categories/:id` | Update / remove category |
| PATCH | `/categories/:id/status` | Toggle active |
| PUT | `/categories/:id/activation` | Activate or deactivate a global item for the city (city scopes only) |
| GET / POST | `/attributes` | List / create attribute |
| PATCH / DELETE | `/attributes/:id` | Update / remove attribute |
| PATCH | `/attributes/:id/status` | Toggle active |
| PUT | `/attributes/:id/activation` | Per-city activation (city scopes only) |
| PUT | `/attributes/:id/categories` | Link attribute to categories |
| GET / POST | `/synonyms` | List / create synonym |
| DELETE | `/synonyms/:id` | Remove synonym |

Curation of the AI enrichment mirrors the same two-scope pattern (3 endpoints each):

| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | `.../discovery/curation/establishments` | SA / FR | Queue filtered by priority (low-confidence, stale) |
| GET | `.../discovery/curation/establishments/:id` | SA / FR | Enrichment detail for review |
| PUT | `.../discovery/curation/establishments/:id` | SA / FR | Save human correction (locks `source=OWNER`, marks index STALE) |

Base paths: `/api/v1/admin/discovery/curation` (SUPER_ADMIN) and `/api/v1/franchisee/discovery/curation` (FRANCHISEE).

### Guide assistant (conversational guide)
| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| POST | `/api/v1/admin/guide-assistant/test` | GuideAssistantAdminController | SA | Run a message through the conversational guide for a city (own throttle 20/min prod, 60 dev); returns reply text, suggestions and a full ranking debug payload |

The public/channel entrypoint (`HandleIncomingMessageUseCase` behind `MessagingChannelPort`) exists but has no HTTP controller yet — only the local test adapter and this admin console exercise it.

### Marketing
| Method | Path | Controller | Roles | Purpose |
|---|---|---|---|---|
| GET / POST | `/api/v1/admin/marketing/agents` | MarketingAdminController | SA | List / create agent |
| PUT | `/api/v1/admin/marketing/agents/:id` | MarketingAdminController | SA | Update agent |
| PATCH | `/api/v1/admin/marketing/agents/:id/status` | MarketingAdminController | SA | Toggle agent |
| PUT | `/api/v1/admin/marketing/agents/reorder` | MarketingAdminController | SA | Reorder catalog |
| PUT | `/api/v1/admin/marketing/agent-versions` | MarketingAdminController | SA | Publish agent version |
| PUT | `/api/v1/admin/marketing/global-instructions` | MarketingAdminController | SA | Upsert global AI instructions |
| GET | `/api/v1/franchisee/marketing/agents` | MarketingFranchiseePortalController | FR | Available agent catalog |
| GET / PUT | `/api/v1/franchisee/marketing/brand-profile` | MarketingFranchiseePortalController | FR | Read / save brand palette |
| POST | `/api/v1/franchisee/marketing/sessions` | MarketingFranchiseePortalController | FR | Start adaptive interview |
| POST | `/api/v1/franchisee/marketing/sessions/:id/answers` | MarketingFranchiseePortalController | FR | Answer next question |
| GET | `/api/v1/franchisee/marketing/sessions/:id` | MarketingFranchiseePortalController | FR | Session state |
| GET / PATCH | `/api/v1/franchisee/marketing/sessions/:id/review` | MarketingFranchiseePortalController | FR | Read / edit pre-generation review |
| POST | `/api/v1/franchisee/marketing/sessions/:id/generate` | MarketingFranchiseePortalController | FR | Confirm and generate campaign |
| POST | `/api/v1/franchisee/marketing/posts/:id/refine` | MarketingFranchiseePortalController | FR | Refine post copy with AI |
| POST | `/api/v1/franchisee/marketing/posts/:id/images/retry` | MarketingFranchiseePortalController | FR | Retry image generation |
| GET | `/api/v1/franchisee/marketing/posts/:id/images/status` | MarketingFranchiseePortalController | FR | Poll image generation |
| GET | `/api/v1/franchisee/marketing/campaigns` | MarketingFranchiseePortalController | FR | List campaigns |
| GET / DELETE | `/api/v1/franchisee/marketing/campaigns/:id` | MarketingFranchiseePortalController | FR | Detail / delete campaign |
| DELETE | `/api/v1/franchisee/marketing/posts/:id` | MarketingFranchiseePortalController | FR | Delete post |

## 6. User Journeys (Frontend)
**49 pages and 6 layouts** in `admin/`, plus a single public page in `pwa/`. Route groups `(super-admin)`, `(franchisee)`, `(establishment-owner)` and `(protected)` do not appear in the URL.

### Routes — Super Admin
Layout guard: authenticated + SUPER_ADMIN + `AdminShell`; `mustChangePassword` redirects to `/alterar-senha`.

| Route | Component | Purpose |
|---|---|---|
| `/cidades`, `/cidades/nova`, `/cidades/[id]/editar` | `CityTable`, `CityForm` | City registry with stats and filters |
| `/franqueados`, `/franqueados/novo`, `/franqueados/[id]/editar` | `FranchiseeTable`, `FranchiseeCreateForm` | Franchisee registry, city links, temp password dialog |
| `/precificacao-catalogo` | `AdminPricingCatalogView` | City prices, billing catalog, wallet pendencies |
| `/taxonomia` | `TaxonomyShell`, `TaxonomyOverviewCards` | Global taxonomy metrics |
| `/taxonomia/categorias`, `/atributos`, `/sinonimos` | `TaxonomyCategoriesView` etc. | Global taxonomy CRUD |
| `/taxonomia/curadoria`, `/taxonomia/curadoria/[id]` | `TaxonomyCurationView`, `SemanticCurationDetail` | Enrichment review queue and correction |
| `/assistente/chat-teste` | `GuideAssistantTestChat`, `GuideAssistantDebugPanel`, `GuideSuggestionList` | Test console for the conversational guide: pick a city, chat, and inspect the ranking debug per reply |

### Routes — Franchisee
Layout guard: authenticated + FRANCHISEE + `FranchiseeShell`.

| Route | Component | Purpose |
|---|---|---|
| `/dashboard` | `FranchiseeDashboard` | Landing panel |
| `/comissoes` | `FranchiseeCommissionsView` | Commission statement and summary |
| `/clientes` | `FranchiseeClientsView` | Clients with billing status |
| `/campanhas` | `MarketingCampaignsListView` | Campaign history |
| `/campanhas/catalogo` | `MarketingCatalogView` | Agent catalog |
| `/campanhas/perfil-marca` | `BrandProfileForm` | Brand name and palette |
| `/campanhas/agentes/[agentKey]/onboarding` | `AgentOnboardingPageClient` | Adaptive interview (up to 4 questions) |
| `/campanhas/agentes/[agentKey]/onboarding/revisao` | `OnboardingReviewPageClient` | Edit answers before generating |
| `/campanhas/agentes/[agentKey]/conteudo/[id]` | `CampaignContentView` | Generated posts and images |
| `/campanhas/agentes/[agentKey]/conteudo/[id]/refinar` | `CampaignRefineView` | Refine copy / regenerate image |
| `/taxonomia-cidade` (+ `/categorias`, `/atributos`, `/sinonimos`, `/curadoria`, `/curadoria/[id]`) | `FranchiseeTaxonomyShell`, `CityScopeSelector` | City-scoped taxonomy and curation; city chosen via `?cidade=` |

### Routes — Establishment Owner
Public entry pages carry no guard, only `OwnerThemeProvider` (`data-theme="owner"`). Protected pages require authenticated + ESTABLISHMENT_OWNER + `EstablishmentOwnerShell`; `/estabelecimentos/*` additionally requires a complete profile.

| Route | Component | Purpose |
|---|---|---|
| `/entrar`, `/entrar/erro` | `GoogleSignInButton`, `CityContextChip` | Google sign-in bound to the hostname's city; role-conflict error |
| `/selecionar-cidade` | `CitySelector` | Manual city choice when the hostname does not resolve |
| `/completar-perfil` | `CompleteProfileForm` | Profile completion (journey step 1/2) |
| `/onboarding` | `EstablishmentEmptyState` | First-establishment CTA (step 2/2) |
| `/estabelecimentos`, `/novo`, `/[id]` | `OwnerDashboard`, `EstablishmentNameForm`, `EstablishmentEditor` | List, quick create by name, tabbed editor |
| `/assinaturas` | `OwnerSubscriptionsView` | Subscriptions per establishment |
| `/assinaturas/contratar` | `OwnerCheckoutView` | Pre-checkout with terms acceptance |
| `/assinaturas/catalogo` | `AddonsCatalogView` | Module and service add-ons |
| `/assinaturas/checkout/{sucesso,cancelado,expirado}` | `CheckoutReturnView` | Hosted checkout return, polls until terminal status |
| `/faturas` | `InvoicesHistoryView` | Invoice history |
| `/avaliacoes` | `ReviewsView` | Reviews, replies and reports |

Transversal: `/` redirects by role (franchisee → `/dashboard`, owner → `/estabelecimentos`, super admin → `/cidades`), `/login` for credential roles, `/alterar-senha` for forced password change. Route handlers `/api/auth/google` and `/api/auth/google/callback` implement the OAuth BFF.

### Guards and city context
`admin/src/proxy.ts` (Next.js 16 Proxy, the successor to `middleware.ts`) intercepts a path matcher and does two things: redirects unauthenticated requests (owner-protected paths → `/entrar`, everything else → `/login`) based on the presence of the access-token cookie, and resolves the city from the `host` header via `GET /v1/cities/by-hostname/{host}`, storing `city.id` in a 30-day cookie. Paths outside the matcher rely on server-layout guards (`assertAuthenticated`, `assertRole`) and on the `apiClient`, which redirects to `/login?error=session` on any 401. The `X-City-Context` header is attached automatically to establishment, owner-billing and checkout-session calls.

The owner journey has its own gate (`owner-journey-guards.ts`): an incomplete profile forces `/completar-perfil`; a complete profile with zero establishments forces `/onboarding`; otherwise `/estabelecimentos`.

### Key flows
```mermaid
flowchart LR
    A[Super Admin logs in] --> B[Creates city with slug and hostname]
    B --> C[Sets monthly price for the city]
    C --> D[Creates franchisee with temp password]
    D --> E[Links cities and records wallet]
```

```mermaid
flowchart LR
    F[Owner opens city subdomain] --> G[Google sign-in]
    G --> H[Completes profile]
    H --> I[Creates establishment by name]
    I --> J[Tabs: identity, media, profile+map, hours+contact]
    J --> K[Listing complete, published during trial]
    K --> L[Hosted checkout at Asaas]
    L --> M[Webhook confirms, split pays franchisee]
```

```mermaid
flowchart LR
    N[Owner saves name, description, category] --> O[Source hash changed?]
    O -->|yes| P[AI enrichment: services, specialties, keywords]
    P --> Q[Canonical text and content hash]
    Q --> R[Embedding stored in pgvector]
    R --> S[Natural-language search with weighted ranking]
    O -->|no| S
    P --> T[Low confidence goes to curation queue]
    T --> U[Human correction locks the profile]
```

```mermaid
flowchart LR
    A[Message arrives for a city] --> B{Refine of the previous query?}
    B -->|no| C[New query]
    B -->|yes| D[Reuse query, exclude already-suggested]
    C --> E[Semantic search over discovery facade]
    D --> E
    E --> F{Any eligible match?}
    F -->|yes| G[Reply with up to 5 ranked options]
    F -->|no| H[Honest fallback with city categories]
    G --> I[Store short memory: last turns, previous query, suggested ids]
    H --> I
```

The establishment editor advances through four tab groups in order (`ESTABLISHMENT_TAB_GROUPS`): **Identity** (name, slug, description) → **Media** (cover, logo, gallery) → **Business profile** (taxonomy, address, map pin) → **Hours and contact**. A stepper with progress badges is shown while `isComplete` is false, and each tab saves independently through its own Server Action.

### Public showcase (PWA)
The PWA has a single unauthenticated route. It reads the hostname, resolves the city, and lists the city's eligible establishments as cards or a list (`ShowcaseHero`, `ShowcaseGrid`, `PwaEstablishmentCard`, `LayoutSwitcher`). An unresolvable hostname or an unavailable backend renders `CityNotFoundCard` instead of failing. The public DTO exposes only `id`, `name`, `slug`, `category`, `addressSummary` and `coverUrl` — cover URLs are resolved server-side so storage keys never reach the browser. Bottom navigation reserves Events and News as disabled placeholders, and there is no detail page yet.

## 7. Module Map
| Module | Path | Purpose | Depends on |
|---|---|---|---|
| auth | `backend/src/modules/auth/` | Local + Google login, JWT, change password | users schema, Redis lock, google-auth-library |
| cities | `backend/src/modules/cities/` | City CRUD + public hostname resolution | geo schema |
| franchisees | `backend/src/modules/franchisees/` | Franchisee CRUD, city links, wallet, portal | franchise + identity schemas, cities |
| establishment-owners | `backend/src/modules/establishment-owners/` | Owner profile `/me` | establishment + identity schemas |
| establishments | `backend/src/modules/establishments/` | Tabbed CRUD, media confirm, completeness, taxonomy facade, public listing | media, cities, discovery (taxonomy facade), billing projection |
| reviews | `backend/src/modules/reviews/` | Reviews, replies, reports, reputation summary | establishments facade |
| billing | `backend/src/modules/billing/` | City prices, catalog, subscriptions, hosted checkout, invoices, commissions, webhooks, eligibility projection | Asaas provider, establishments + franchisees facades, queue |
| discovery | `backend/src/modules/discovery/` | Taxonomy (global + per city), AI enrichment, embeddings, semantic search, curation; exposes `DiscoverySearchFacade` (search + city category availability) | core/ai, establishments facade, pgvector |
| guide-assistant | `backend/src/modules/guide-assistant/` | Conversational city guide: city resolution, intent (new/refine), semantic search over the discovery facade, deterministic responder, short memory, channel port + local test adapter, Super Admin test endpoint | discovery facade, cities, Redis/in-memory store |
| marketing | `backend/src/modules/marketing/` | Agents, versions, brand profile, AI interview, campaign and image generation, quota | core/ai, franchisees facade, queue, media |
| media | `backend/src/modules/media/` | Storage port + local driver + upload endpoint | filesystem (S3-ready) |
| core/ai | `backend/src/core/ai/` | Provider-agnostic text, image and embedding ports; OpenAI and Higgsfield adapters | openai SDK, fetch |
| core/queue | `backend/src/core/queue/` | BullMQ registration, enqueuer ports, processors (webhooks, billing maintenance, split sync, indexing, images) | Redis; skipped when `QUEUE_WORKERS_ENABLED` is off |
| core/database | `backend/src/core/database/` | Drizzle service, 25 schema files, 22 migrations, search_path | PostgreSQL + PostGIS + pgvector |
| core (other) | `backend/src/core/` | Env config/validation, global guards, health | — |
| common | `backend/src/common/` | BaseEntity, pagination contract, city-context parsing | — |
| infra | `backend/src/infra/` | Seed, schema guard, login-lock service | Redis, pg |
| admin actions | `admin/src/actions/` | Server Actions BFF with the `ActionResult` pattern (incl. `guide-assistant.actions.ts`) | api-client, session-cookies |
| admin features | `admin/src/features/` | Feature UI incl. establishment tabs, taxonomy, curation, checkout, campaigns, reviews, guide-assistant test chat | components/ui, react-hook-form + zod |
| admin lib | `admin/src/lib/` | `api-client` (server-only), session cookies, assert-role, city-context, ViaCEP, Nominatim | — |
| pwa | `pwa/src/` | Public per-city showcase resolved by hostname | backend public endpoints |

## 8. Infrastructure
```mermaid
graph TD
    DEV[foreman Procfile: backend 3002, admin 3000, pwa 3003] --> PG[(PostgreSQL + PostGIS + pgvector)]
    DEV --> RD[(Redis: locks + BullMQ)]
    UAT[docker-compose.uat.yml: 3 apps on 8080] --> MIG[backend-migrate one-shot]
    MIG --> PG
    BE[backend] --> ST[Local media storage ./storage via MediaStoragePort]
    BE --> AS[Asaas API + webhooks]
    BE --> OA[OpenAI: text, embeddings]
    BE --> HF[Higgsfield: images]
    W[BullMQ workers] --> RD
    W --> OA
    W --> HF
```

| Service | Type | Purpose |
|---|---|---|
| PostgreSQL + PostGIS + pgvector | Database (external, Neon) | Primary storage, 7 schemas, geolocation, 1536-dim embeddings with HNSW |
| Redis | Cache + queue broker (external) | Login lockout counters, BullMQ queues, and the guide-assistant conversation store + per-sender rate limit (swappable to in-memory via env) |
| BullMQ workers | Background processing | Asaas webhooks, billing maintenance, split sync, semantic indexing, image generation |
| Local filesystem | Storage | Media uploads (`STORAGE_DRIVER=local`; S3 adapter is the planned swap behind the same port) |
| Docker Compose UAT | Containers | 3 apps on 8080 with a one-shot migrate gate |
| foreman / Procfile | Dev orchestration | `npm run dev` |

No AWS or Cognito at this stage; CI/CD (Bitbucket Pipelines) is planned and not yet versioned. Workers are opt-in via `QUEUE_WORKERS_ENABLED` — when off, the BullMQ module is not registered and enqueuers run inline, so CI and E2E boot without Redis.

## 9. Environment Variables
Backend variables are validated by Joi at boot (`core/config/env.validation.ts`), so a missing required value fails fast.

### Backend — required
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `REDIS_URL` | Redis connection |
| `JWT_ACCESS_SECRET` | JWT signing (min 32 chars) |
| `CORS_ORIGINS` | Allowed origins — **validated but currently unused**, since `enableCors` is not called |
| `GOOGLE_CLIENT_ID` | Google ID token audience |
| `ASAAS_BASE_URL`, `ASAAS_CHECKOUT_BASE_URL`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN` | Asaas API, hosted checkout fallback link, auth and webhook token |
| `APP_PUBLIC_BASE_DOMAIN` | Base domain for per-city callback URLs (`https://{city}.{domain}/...`) |
| `OPENAI_API_KEY` | AI text and embeddings (defaults to a stub only when `NODE_ENV=test`) |
| `HIGGSFIELD_API_KEY_ID`, `HIGGSFIELD_API_KEY_SECRET` | Required only while `IMAGE_PROVIDER=higgsfield` |
| `GUIDE_ASSISTANT_SENDER_REF_SALT` | Salt (min 16 chars) for hashing conversation sender ids; required outside `test` |

### Backend — tunable with defaults
| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV`, `PORT` | `dev`, `3002` | Runtime |
| `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_TTL_SECONDS`, `LOGIN_LOCK_STORE` | 5, 900, `redis` | Lockout tuning |
| `STORAGE_DRIVER`, `STORAGE_LOCAL_PATH`, `STORAGE_LOCAL_BASE_URL` | `local`, `./storage`, `http://localhost:3002` | Media storage |
| `BILLING_TRIAL_DAYS`, `BILLING_GRACE_DAYS` | 15, 10 | Trial and grace windows |
| `BILLING_CHECKOUT_EXPIRATION_MINUTES` | 60 | Checkout session expiry (Asaas accepts 10–1440) |
| `BILLING_VITRINE_GATE_ENABLED` | `false` | Whether delinquency actually unpublishes a listing |
| `BILLING_RECONCILE_LOOKBACK_DAYS`, `BILLING_RECONCILE_MAX_LOOKUPS` | 35, 200 | Reconciliation job bounds |
| `OPENAI_TEXT_MODEL`, `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY` | `gpt-4.1-mini`, `gpt-image-1`, `high` | AI models |
| `IMAGE_PROVIDER` | `higgsfield` | Image provider switch (`higgsfield` \| `openai`) |
| `HIGGSFIELD_BASE_URL`, `HIGGSFIELD_SOUL_ENDPOINT`, `HIGGSFIELD_RESOLUTION`, `HIGGSFIELD_POLL_INTERVAL_MS`, `HIGGSFIELD_POLL_TIMEOUT_MS` | platform URL, `/higgsfield-ai/soul/standard`, `2K`, 2000, 120000 | Image generation and polling |
| `MARKETING_MONTHLY_QUOTA` | 200 | AI calls per franchisee per month |
| `EMBEDDING_PROVIDER`, `OPENAI_EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS` | `openai`, `text-embedding-3-small`, 1536 | Embedding generation |
| `SEMANTIC_SEARCH_MIN_SIMILARITY`, `SEMANTIC_SEARCH_CANDIDATE_LIMIT` | 0.35, 50 (max 200) | Relevance threshold and recall |
| `SEMANTIC_SEARCH_WEIGHT_SIMILARITY` / `_RATING` / `_PROXIMITY` / `_OPEN_NOW` | 0.5 / 0.2 / 0.2 / 0.1 | Ranking weights |
| `GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS`, `GUIDE_ASSISTANT_MAX_SUGGESTIONS`, `GUIDE_ASSISTANT_RATE_LIMIT_PER_MIN` | 1800, 5 (max 10), 20 | Conversation memory TTL, suggestions per reply, per-sender rate limit |
| `GUIDE_ASSISTANT_CONVERSATION_STORE` | `redis` | Conversation state backend (`redis` \| `memory`) |
| `THROTTLE_DISABLED` | unset | Disable rate limiting for Playwright and load tests |
| `QUEUE_WORKERS_ENABLED` | off in test | Register BullMQ workers |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | — | Seed only |
| `E2E_MOCK_GOOGLE`, `FRANCHISEE_COMMISSIONS_SKIP_CITY_FILTER` | unset | Test fixtures and debug escape hatch (never in production) |

### Admin (BFF)
| Variable | Purpose | Required |
|---|---|---|
| `BACKEND_BASE_URL`, `BACKEND_ORIGIN`, `APP_PUBLIC_ORIGIN` | BFF targets and public origin | Yes |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI` | Google OAuth code flow | Optional |
| GA4 measurement id | Analytics via `@next/third-parties` | Optional |

> `backend/.env.local.example` duplicates the embeddings block (`EMBEDDING_PROVIDER`, `OPENAI_EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS` appear twice) and omits `BILLING_VITRINE_GATE_ENABLED`, `BILLING_RECONCILE_*` and `QUEUE_WORKERS_ENABLED`. Treat `env.validation.ts` as the authoritative list.

## 10. Authentication & Authorization
Guard chain applied globally in order: `AppThrottlerGuard` → `JwtAuthGuard` (Bearer, opt-out via `@Public`) → `RolesGuard` (`@RequireRoles`). Anything without `@RequireRoles` is reachable by any authenticated user.

Three roles: **SUPER_ADMIN** (cities, franchisees, prices and catalog, global and per-city taxonomy, curation, semantic search, conversational-guide test console, marketing agents), **FRANCHISEE** (own portal, wallet, commissions, clients, taxonomy and curation for their cities, marketing campaigns), **ESTABLISHMENT_OWNER** (own profile, own establishments, billing and checkout, invoices, reviews).

Local login uses Passport local with bcrypt hashes and a Redis-backed lockout; `mustChangePassword` forces `/alterar-senha` on first access. Google login is a BFF flow: the admin route handler exchanges the OAuth code, signs a state carrying nonce + cityId + return origin, and sends the resulting ID token to `POST /v1/auth/google`, where a composite verifier (real Google, or an E2E fixture when `E2E_MOCK_GOOGLE=true`) validates it and auto-provisions the owner. An email already bound to another role fails with a role-conflict reason instead of silently switching roles.

Two tenancy layers sit on top of roles. `CityContextGuard` requires an active city context on establishment, owner-billing and review routes, so an owner cannot reach into another city. Discovery derives the city from the **establishment** rather than from the client, which removes an entire class of scope-escalation and avoids extending the actor model to owners. The admin never exposes the JWT to the browser: tokens live in httpOnly cookies and every call is proxied by Server Actions.

## 11. Testing Strategy
| Type | Tool | Pattern | Location |
|---|---|---|---|
| Unit (backend) | Vitest | co-located `*.spec.ts` for entities, VOs, domain services, use cases, guards | `backend/src/**` |
| E2E (backend) | Vitest + Supertest | in-process app per feature, real HTTP, real Postgres | `backend/test/*.e2e-spec.ts` |
| Integration (opt-in) | Vitest + pg | pgvector, HNSW and migration behaviour behind an explicit flag | `backend/src/core/database/`, discovery infra |
| Unit (admin) | Vitest + Testing Library (happy-dom/jsdom) | co-located `*.test.ts(x)`; mocks for `server-only`, `next/cache`, `next/navigation`, `next/dynamic` | `admin/src/**`, `admin/src/test/mocks/` |
| E2E (admin) | Playwright + `@axe-core/playwright` | `test:e2e`, accessibility assertions included | `admin/` |
| Schema smoke | tsx script | `db:check-schema` + root `npm run smoke` — fails fast when migrations are pending | `backend/scripts/`, `scripts/` |

AI and payment providers are always exercised through their ports, so tests inject deterministic fakes rather than calling OpenAI, Higgsfield or Asaas. Queue enqueuers run inline when workers are disabled, which keeps E2E free of Redis.

## 12. Architectural Decisions (ADRs)
Decisions are anchored to the task folder that recorded them (`tasks/NNN-*/techspec.md` § Decisões Principais, or `progress.md` for stakeholder calls) rather than to a date, because the task number is the verifiable reference.

| # | Decision | Source | Status | Rationale |
|---|---|---|---|---|
| 1 | `prepare` script skips `lefthook install` when git is absent | 001 | Accepted | CI, sandbox and Windows environments failed `npm install` |
| 2 | No response envelope; controllers return the payload directly | 002 | Accepted | A global interceptor would force a coordinated backend + admin + tests refactor |
| 3 | Tasks split by layer (domain/application vs infra/API) | 002 | Accepted | Enables TDD per layer |
| 4 | City slug manual, required and globally unique; hostname optional and globally unique | 003 | Accepted | Stakeholder decision |
| 5 | Auto-migrate in dev via `prestart:dev`; smoke fails fast when tables are missing | 005 | Accepted | Fixed HTTP 500s caused by pending migrations |
| 6 | Manual auth (Passport + JWT + bcrypt), no Cognito or AWS in this phase | 001 | Accepted | Cost and simplicity |
| 7 | Media storage behind `MediaStoragePort` with a local driver | 006 | Accepted | S3 swap without touching use cases |
| 8 | Franchisee = `users` + `franchisees`, with no unique on `city_id` | 004 | Accepted | Auth reuses `users`; city history stays possible, integrity via transactional use case |
| 9 | PostgreSQL split into domain schemas, English `establishment` deliberately distinct from the legacy `estabelecimento` | 010 | Accepted | Avoids confusing the two when reading `\dn` in psql |
| 10 | Trial derived from `created_at`, with no subscription row until contracting | 011 | Accepted | Removes coupling at creation and a reconciliation job; cost is status computed on read |
| 11 | One Asaas subscription per contracted item | 011 | Accepted | Natural semantics without proration; cost is multiple charges per month, visible in invoices |
| 12 | AI/payment providers behind ports with env-selected implementations | 011, 019, 020 | Accepted | Provider swap and deterministic tests; rollback without redeploy |
| 13 | Queue registration gated by `QUEUE_WORKERS_ENABLED` | 011 | Accepted | Boots without Redis in CI and E2E |
| 14 | Hosted Asaas checkout instead of an in-app card form | 013 | Accepted | Removes card data from our surface; PCI burden stays with the provider |
| 15 | Public callback URLs default to `https`, with an http exception for dev TLDs (`.local`, `.localhost`, `.test`) | 016 | Accepted | Per-city dev does not use `localhost`; safe default for unknown hosts. Requires `guia.local:3000` in dev |
| 16 | Claimable establishment reuses the `establishments` table as a state transition | 017 | Accepted | Avoids duplicating schema, VOs and completeness; cost is a nullable `owner_id` with a CHECK |
| 17 | Public showcase endpoint keyed by city slug, `coverUrl` resolved server-side, consumed directly by RSC | 018 | Accepted | Cacheable and explicit; storage keys and the backend URL never reach the browser |
| 18 | Marketing agents configured in the database and versioned immutably | 019 | Accepted | New agents without redeploy, with auditability |
| 19 | Hybrid execution: text synchronous, images queued with polling | 019 | Accepted | Text needs immediate schema validation; image latency is absorbed by the worker |
| 20 | Higgsfield integrated over plain `fetch`, not its SDK, and selected by env | 020 | Accepted | Matches the Asaas provider pattern, no new dependency, injectable for tests, instant rollback to OpenAI |
| 21 | Billing eligibility materialized onto `establishments` instead of joining billing | 022 | Accepted | Breaks the `establishments` ↔ `billing` cycle and keeps the public query on a single index |
| 22 | `billing_eligible_until` instead of a plain boolean | 022 | Accepted | Trial, grace and paid periods expire on their own; the job converges rather than being the mechanism |
| 23 | Reviews as their own module, with the reply stored as columns | 023 | Accepted | Independent lifecycle, and the one-reply rule needs no extra index or join; reply history is not preserved |
| 24 | Conversational assistant as a modular monolith designed for extraction, not a separate service | 024 | Accepted | Eligibility must stay single-sourced and there is no microservice infra; ports are the extraction seams and pgvector fits the same Postgres |
| 25 | Abstract messaging channel with its table from day one | 024 | Accepted | Models the "one channel per city" invariant even before any UI exists |
| 26 | Two-stage semantic search: pgvector retrieves by pure distance, ranking recomputed in memory | 025 | Accepted | A composite or inverted `ORDER BY` defeats the HNSW index; weights become tunable without SQL. Cost is recall bounded by the candidate limit |
| 27 | Taxonomy write port kept separate from the read port used by enrichment | 026 | Accepted | Cohesion: ~18 CRUD methods would overload a port whose purpose is building canonical text |
| 28 | Per-city taxonomy via nullable `city_id` instead of parallel tables | 027 | Accepted | No duplicated CRUD, cross-scope hierarchy for free, no backfill; cost is partial unique indexes and scope discipline in every query |
| 29 | City activation is opt-out (absence of a row means active) | 027 | Accepted | No existing city changes behaviour and no per-city seeding; opt-in was rejected for requiring N cities × M items |
| 30 | Discovery derives the city from the establishment, never from the client | 028 | Accepted | Eliminates a class of scope escalation and avoids extending the actor model to owners |
| 31 | Guide-assistant reply composed by a deterministic responder behind `AssistantResponderPort` | 024 | Accepted | Ships a predictable, testable, zero-token reply now; the port is the seam to drop in an LLM responder later without touching the flow |
| 32 | Guide search consumes the discovery `DiscoverySearchFacade` instead of its own query | 024 | Accepted | Eligibility, threshold and ranking stay single-sourced with the vitrine/admin search; the guide only reformats results |
| 33 | Conversation state and rate limit behind `ConversationStorePort` (Redis default, in-memory for tests) + salted `senderRef` hash | 024 | Accepted | Short memory without schema churn, boots without Redis in tests, and no raw sender identifier is persisted |

## 13. Integration Points
| System | Protocol | Purpose | Direction |
|---|---|---|---|
| Asaas | HTTPS REST + webhooks | Hosted checkout, subscriptions, charges, PIX, commission split | Outbound calls, inbound webhooks (token-guarded, idempotent by event id) |
| OpenAI | HTTPS REST (SDK) | Semantic enrichment, embeddings (`text-embedding-3-small`, 1536 dims), marketing copy, fallback image provider | Outbound |
| Higgsfield | HTTPS REST (`fetch`) | Campaign image generation (Soul Standard), async with polling | Outbound |
| Google OAuth / Identity | HTTPS (OAuth code + ID token) | Establishment owner sign-in and provisioning | Outbound verify |
| ViaCEP | HTTPS REST | Address autofill from postal code | Outbound (admin) |
| Nominatim (OSM) | HTTPS REST | Geocoding the map pin | Outbound (admin) |
| OpenStreetMap tiles | HTTPS | Leaflet map rendering | Outbound (browser) |
| Google Analytics 4 | HTTPS (`@next/third-parties`) | Frontend analytics | Outbound (browser) |
| WhatsApp providers (Meta Cloud, Evolution) | — | Conversational city guide | Channel abstracted behind `MessagingChannelPort`; the `guide-assistant` flow is live with a **`LOCAL_TEST` adapter** (Super Admin console). A real WhatsApp adapter is still **not implemented** |

## 14. Conventions & Patterns
| Convention | Description | Example |
|---|---|---|
| Clean Architecture per module | `modules/<feature>/{domain,application,infra}`; repository ports in `domain/`, single-purpose use cases. `guide-assistant` additionally keeps service gateways (responder, search, channel, store) in `application/gateways/` | `search-establishments.use-case.ts`, `semantic-index-repository.port.ts`, `assistant-responder.port.ts` |
| Reason codes over thrown domain errors | One enum file per module, mapped to HTTP at the boundary | `*-reason-codes.ts` |
| Facades for cross-module reads | A module exposes a narrow facade instead of its repositories, avoiding cycles | `EstablishmentTaxonomyFacade`, `BillingFacade` |
| Provider-agnostic AI | `core/ai` declares text, image and embedding ports; adapters are chosen by env | `IMAGE_PROVIDER`, `EMBEDDING_PROVIDER` |
| Hash-triggered pipelines | `sourceHash` guards enrichment, `contentHash` guards embedding; unchanged input costs nothing | `semantic-text.service.ts` |
| Human-over-AI precedence | `source = OWNER` locks a profile, its attributes and its category against automated overwrite | `enrich-establishment-profile.use-case.ts` |
| Global-with-city-override | Taxonomy rows with `city_id IS NULL` are global; per-city rows override; activation is opt-out | `taxonomy.schema.ts`, `city-taxonomy-scope.service.ts` |
| DB schemas + soft delete | 7 PG schemas, snake_case, `deleted_at` filtered in repositories | `core/database/schema/` |
| Pagination contract | Shared `PaginationQueryDto` + helper | `common/pagination/` |
| BFF `ActionResult` | Server Actions return a discriminated result; tokens stay server-side; `runAction` rethrows Next redirects | `admin/src/lib/action-result.ts` |
| Thin route shells | `app/` routes delegate to `features/`; pages prefetch and pass data down | `admin/src/features/establishment-owner/` |
| Path aliases | `~/*` → `src/*` in backend and admin | `import { users } from '~/core/database/schema'` |
| No npm workspaces | `npm --prefix <pkg>` from root scripts | `ci:lint`, `ci:test` |

## 15. Team & Capacity
<!-- Consumido por /planejar-sprints. Setado na primeira invocação da skill, atualizado a cada feature encerrada. Unidade: HORA (não story points). -->
<!-- size/composition/sprint_duration_days/cicd_configured preservados da geração de 2026-08-13. hours_per_day, focus_factor e ai_factor são defaults assumidos (sem input do usuário) — confirmar antes do primeiro /planejar-sprints. O campo velocity_history da versão anterior foi descontinuado: a unidade agora é hora, não ponto. -->
- size: 1
- composition: full-stack
- sprint_duration_days: 14  <!-- dias corridos -->
- hours_per_day: 6  <!-- horas produtivas por dev (assumido) -->
- focus_factor: 0.7  <!-- fração do tempo disponível que vira trabalho de task (assumido) -->
- ai_factor: 0.6  <!-- previsto com IA ÷ baseline tradicional; default sem histórico -->
- ai_factor_history: []  <!-- fator observado por feature encerrada, append-only (últimos 10) -->
- cicd_configured: false  <!-- vira true após o primeiro Sprint 0 de uma feature ser encerrado -->
<!-- END:product-context-pack -->
