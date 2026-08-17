---
name: guia-comercial-api-contracts
description: REST API contract of the Guia Comercial backend — 146 endpoints across 24 controllers under /api (auth, cities, franchisees, establishments, reviews, billing, discovery/taxonomy/search, guide-assistant, marketing), roles required, guards and API conventions. Generated from PRODUCT_CONTEXT_PACK.md §5.
~tokens: 4100
---

# Guia Comercial — API Contracts (L3)

Global prefix `api`; `v1` is written into controller paths — **NestJS versioning is not enabled**. Swagger UI at `/docs` (non-prod only), Bearer auth. Helmet on. **`enableCors` is never called**, even though `CORS_ORIGINS` is a required env var: the admin BFF calls the API server-to-server, so no browser origin needs it.

Guard chain applied globally, in order: `AppThrottlerGuard` → `JwtAuthGuard` → `RolesGuard`. `(public)` = `@Public` opt-out; role names come from `@RequireRoles`; **no `@RequireRoles` means any authenticated user**.

**146 endpoints / 24 controllers.** Access by role: public 8, SUPER_ADMIN 77, FRANCHISEE 43, ESTABLISHMENT_OWNER 33, any authenticated 1.

Extra guards: `CityContextGuard` on `EstablishmentsController`, `OwnerBillingController`, `ReviewsController`; `AsaasWebhookGuard` on the webhook; `AuthGuard('local')` on login; `@Throttle` on login/google and on checkout routes.

## Auth — `AuthController`
| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/auth/login` | public | Local login (email+password) → JWT; lockout after repeated failures; throttled |
| POST | `/api/v1/auth/google` | public | Verify Google ID token; auto-provision ESTABLISHMENT_OWNER; throttled |
| POST | `/api/v1/auth/logout` | authenticated | Logout (204, stateless) |
| POST | `/api/v1/auth/change-password` | SUPER_ADMIN, FRANCHISEE | Change password (clears `mustChangePassword`) |

## Health
| GET | `/api/health/live` | public | Liveness |

## Cities — `CitiesController` + `CitiesPublicController`
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/cities` | SUPER_ADMIN | Paginated list with filters |
| POST | `/api/v1/cities` | SUPER_ADMIN | Create (201) — name, UF, slug, hostname?, country |
| PATCH | `/api/v1/cities/:id` | SUPER_ADMIN | Update |
| PATCH | `/api/v1/cities/:id/status` | SUPER_ADMIN | Activate/deactivate |
| GET | `/api/v1/cities/public` | public | Active cities |
| GET | `/api/v1/cities/by-hostname/:host` | public | Resolve city by hostname (city context) |

## Franchisees — `FranchiseesController` + `FranchiseePortalController`
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/franchisees` | SUPER_ADMIN | Paginated list with filters |
| POST | `/api/v1/franchisees` | SUPER_ADMIN | Create (201) — returns one-time temporary password |
| GET | `/api/v1/franchisees/:id` | SUPER_ADMIN | Detail |
| PATCH | `/api/v1/franchisees/:id` | SUPER_ADMIN | Update name/phone/commission |
| PATCH | `/api/v1/franchisees/:id/status` | SUPER_ADMIN | Toggle status |
| POST | `/api/v1/franchisees/:id/cities` | SUPER_ADMIN | Link city (201) |
| PATCH | `/api/v1/franchisees/:id/cities/:cityId` | SUPER_ADMIN | Swap city link |
| DELETE | `/api/v1/franchisees/:id/cities/:cityId` | SUPER_ADMIN | Unlink city (204) |
| GET | `/api/v1/franchisee/me` | FRANCHISEE | Own profile |
| GET | `/api/v1/franchisee/wallet` | FRANCHISEE | Read Asaas wallet |
| PUT | `/api/v1/franchisee/wallet` | FRANCHISEE | Associate/update wallet (enables the split) |

## Establishment owners — `EstablishmentOwnerPortalController`
| GET / PATCH | `/api/v1/establishment-owner/me` | ESTABLISHMENT_OWNER | Own profile / complete-update profile |

## Establishments — `EstablishmentsController` (all ESTABLISHMENT_OWNER + `CityContextGuard`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/establishments` | List own, city-scoped |
| POST | `/api/v1/establishments` | Create (201) — name → generated slug |
| GET | `/api/v1/establishments/:id` | Detail (tenant-resolved) |
| GET | `/api/v1/establishments/:id/taxonomy` | Effective taxonomy options for the establishment's city |
| PATCH | `/api/v1/establishments/:id/identity` | Name/slug/description tab |
| PATCH | `/api/v1/establishments/:id/profile` | Category + attributes + address/CEP/lat-lng tab (sets `category_source=OWNER`, triggers reindex) |
| PATCH | `/api/v1/establishments/:id/hours` | Business hours tab (jsonb) |
| PATCH | `/api/v1/establishments/:id/contact` | Phone/whatsapp/email/instagram-site tab |
| PATCH | `/api/v1/establishments/:id/status` | Activate/deactivate |
| POST | `/api/v1/establishments/:id/media/presign` | Presign upload (cover/logo/photo) |
| PUT | `/api/v1/establishments/:id/media/cover` | Confirm cover photo |
| PUT | `/api/v1/establishments/:id/media/logo` | Confirm logo |
| DELETE | `/api/v1/establishments/:id/media/cover` | Remove cover (204) |
| DELETE | `/api/v1/establishments/:id/media/logo` | Remove logo (204) |
| POST | `/api/v1/establishments/:id/photos` | Add gallery photo (201) |
| DELETE | `/api/v1/establishments/:id/photos/:photoId` | Remove gallery photo (204) |

## Public showcase + media
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/cities/:citySlug/establishments` | public | **Public city showcase** — active + complete (+ billing gate when enabled); returns `coverUrl`, never storage keys |
| GET | `/api/v1/media/{*path}` | public | Serve media by storage key |
| PUT | `/api/v1/media/upload` | public (`?token=`) | Upload binary via presign token |

## Reviews — `ReviewsController` (ESTABLISHMENT_OWNER + `CityContextGuard`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/establishments/:establishmentId/reviews` | List reviews (filters, pagination) |
| GET | `/api/v1/establishments/:establishmentId/reviews/summary` | Average, total, star distribution, unanswered count |
| POST | `/api/v1/establishments/:establishmentId/reviews/:reviewId/reply` | Create public reply (one per review) |
| PATCH | `/api/v1/establishments/:establishmentId/reviews/:reviewId/reply` | Update reply |
| DELETE | `/api/v1/establishments/:establishmentId/reviews/:reviewId/reply` | Remove reply |
| POST | `/api/v1/establishments/:establishmentId/reviews/:reviewId/report` | Report review (one PENDING at a time) |

## Billing — owner portal (`OwnerBillingController`, ESTABLISHMENT_OWNER + `CityContextGuard`)
All payment intents go through **checkout sessions** — no card token or payer IP in request bodies, and no payer identification is sent to Asaas.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/billing/establishments/:id/overview` | Billing status, trial/grace deadlines, payment method summary, `baseSubscriptionId`, modules, purchases |
| GET | `/api/v1/billing/establishments/:id/checkout-preview` | Pre-redirect quote (monthly price, split, next cycle) |
| POST | `/api/v1/billing/establishments/:id/checkout-sessions` | Create session — body `{ intent: BASE_SUBSCRIPTION \| MODULE \| SERVICE, catalogItemId? }` → `{ sessionId, checkoutUrl, expiresAt }`. `PAYMENT_METHOD_CHANGE` here is 400 |
| POST | `/api/v1/billing/subscriptions/:id/checkout-sessions` | Payment-method change — **no body**; same response shape |
| GET | `/api/v1/billing/checkout-sessions/:id` | Poll status (`PENDING` … `FULFILLED`); `checkoutUrl` returned **only while PENDING**; `billingType`/`subscriptionId` when known |
| DELETE | `/api/v1/billing/subscriptions/:id` | Cancel subscription (stays published until `paidUntil`) |
| GET | `/api/v1/billing/establishments/:id/invoices` | Paginated invoices; pending ones paid via `invoiceUrl`, not inline Pix QR |

**Security contract:** a session outside the owner's scope returns **404 with `CHECKOUT_SESSION_NOT_FOUND`** — identical to a nonexistent one, so the route is not an existence oracle. Scope is checked on `ownerId` **and** `cityId`. Session creation is throttled (5/min prod, 20/min dev); status polling allows 40/min.

**Removed in task 013 (now 404):** `POST …/subscription`, `PUT …/payment-method`, `POST …/modules`, `POST …/services`, `GET …/invoices/:id/pix`.

## Billing — admin (`BillingAdminController`, SUPER_ADMIN)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/billing/cities/prices` | Monthly price per city |
| GET / PUT | `/api/v1/billing/cities/:cityId/price` | Read / set city monthly price (grandfathers existing contracts) |
| GET | `/api/v1/billing/catalog` | List catalog items — **also ESTABLISHMENT_OWNER** |
| POST | `/api/v1/billing/catalog` | Create catalog item |
| PATCH | `/api/v1/billing/catalog/:id` | Update catalog item |
| GET | `/api/v1/billing/pendencies/wallets` | Franchisees missing an Asaas wallet |

## Billing — franchisee (`FranchiseeBillingController`, FRANCHISEE)
| GET | `/api/v1/franchisee/commissions` | Commission statement (excludes REVERSED from summary) |
| GET | `/api/v1/franchisee/commissions/summary` | Aggregated totals + `payingClientsCount` |
| GET | `/api/v1/franchisee/clients` | Clients in own cities with billing status |

## Billing — webhook (`AsaasWebhookController`)
| POST | `/api/v1/billing/webhooks/asaas` | `@Public()` + `AsaasWebhookGuard` | Ingest Asaas events (`PAYMENT_*`, `CHECKOUT_*`, `SUBSCRIPTION_CREATED`, …) |

Auth header is `asaas-access-token`. Idempotent by `asaas_event_id` in `webhook_events`; failures retry via BullMQ (5 attempts, exponential backoff). Dispatch routes by **event family** — only `PAYMENT_*` requires `body.payment`.

## Discovery — semantic index and search (`DiscoveryAdminController`, SUPER_ADMIN)
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/admin/discovery/index/backfill` | Batch (re)index establishments |
| GET | `/api/v1/admin/discovery/index/status` | Index health grouped by status (PENDING/INDEXED/STALE/FAILED) |
| POST | `/api/v1/admin/discovery/search` | **Natural-language search** — returns similarity, final score and the per-signal breakdown; `DISCOVERY_NO_RELEVANT_RESULTS` when nothing clears the threshold |

## Discovery — taxonomy (3 scopes, same endpoint shape)
Base paths:
- **Global (SUPER_ADMIN):** `/api/v1/admin/discovery/taxonomy` — 13 endpoints (no `/overview`, no `/activation`)
- **Per-city (SUPER_ADMIN, any city):** `/api/v1/admin/discovery/cities/:cityId/taxonomy` — 17 endpoints
- **Per-city (FRANCHISEE, own cities):** `/api/v1/franchisee/discovery/taxonomy` — 17 endpoints

| Method | Sub-path | Purpose |
|---|---|---|
| GET | `/overview` | Taxonomy metrics for the scope (city scopes only) |
| GET / POST | `/categories` | List / create |
| PATCH / DELETE | `/categories/:id` | Update / remove |
| PATCH | `/categories/:id/status` | Toggle active |
| PUT | `/categories/:id/activation` | Per-city activation of a global item (city scopes only) |
| GET / POST | `/attributes` | List / create |
| PATCH / DELETE | `/attributes/:id` | Update / remove |
| PATCH | `/attributes/:id/status` | Toggle active |
| PUT | `/attributes/:id/activation` | Per-city activation (city scopes only) |
| PUT | `/attributes/:id/categories` | Link attribute to categories |
| GET / POST | `/synonyms` | List / create |
| DELETE | `/synonyms/:id` | Remove |

Scope reasons: `DISCOVERY_TAXONOMY_GLOBAL_READONLY`, `DISCOVERY_CITY_SCOPE_FORBIDDEN`, `DISCOVERY_TAXONOMY_CROSS_CITY`, `DISCOVERY_TAXONOMY_LINK_SCOPE`, `DISCOVERY_TAXONOMY_CYCLE`, `DISCOVERY_TAXONOMY_HAS_DEPENDENCIES`, `DISCOVERY_TAXONOMY_SLUG_DUPLICATE`.

## Discovery — curation (2 scopes, 3 endpoints each)
Base paths `/api/v1/admin/discovery/curation` (SUPER_ADMIN) and `/api/v1/franchisee/discovery/curation` (FRANCHISEE).

| Method | Sub-path | Purpose |
|---|---|---|
| GET | `/establishments` | Queue filtered by priority (low confidence, stale) |
| GET | `/establishments/:id` | Enrichment detail for review |
| PUT | `/establishments/:id` | Save human correction — sets `source=OWNER` + confidence HIGH, drops AI attributes, marks the index STALE |

## Marketing — admin (`MarketingAdminController`, SUPER_ADMIN)
| GET / POST | `/api/v1/admin/marketing/agents` | List / create agent |
| PUT | `/api/v1/admin/marketing/agents/:id` | Update agent |
| PATCH | `/api/v1/admin/marketing/agents/:id/status` | Toggle agent |
| PUT | `/api/v1/admin/marketing/agents/reorder` | Reorder catalog |
| PUT | `/api/v1/admin/marketing/agent-versions` | Publish immutable agent version |
| PUT | `/api/v1/admin/marketing/global-instructions` | Upsert global AI instructions |

## Marketing — franchisee portal (`MarketingFranchiseePortalController`, FRANCHISEE)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/franchisee/marketing/agents` | Available agent catalog |
| GET / PUT | `/api/v1/franchisee/marketing/brand-profile` | Read / save brand name + palette |
| POST | `/api/v1/franchisee/marketing/sessions` | Start adaptive interview |
| POST | `/api/v1/franchisee/marketing/sessions/:id/answers` | Answer next question |
| GET | `/api/v1/franchisee/marketing/sessions/:id` | Session state |
| GET / PATCH | `/api/v1/franchisee/marketing/sessions/:id/review` | Read / edit pre-generation review |
| POST | `/api/v1/franchisee/marketing/sessions/:id/generate` | Confirm and generate campaign (requires status READY) |
| POST | `/api/v1/franchisee/marketing/posts/:id/refine` | Refine post copy with AI |
| POST | `/api/v1/franchisee/marketing/posts/:id/images/retry` | Retry image generation |
| GET | `/api/v1/franchisee/marketing/posts/:id/images/status` | Poll image generation |
| GET | `/api/v1/franchisee/marketing/campaigns` | List campaigns |
| GET / DELETE | `/api/v1/franchisee/marketing/campaigns/:id` | Detail / delete |
| DELETE | `/api/v1/franchisee/marketing/posts/:id` | Delete post |

Reasons: `MARKETING_QUOTA_EXCEEDED`, `MARKETING_SESSION_NOT_READY`, `MARKETING_INVALID_AI_OUTPUT`, `MARKETING_AI_PROVIDER_ERROR`, `MARKETING_AI_PROVIDER_BILLING`, `MARKETING_SCOPE_FORBIDDEN`, `MARKETING_OUT_OF_SCOPE`.

## Cinema agenda — franchisee + admin (`CinemaAgendaFranchiseeController`, `CinemaAgendaAdminController`)
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/franchisee/cinema-agenda/cinemas` | FRANCHISEE | List cinemas with week overview and quota |
| POST | `/api/v1/franchisee/cinema-agenda/cinemas` | FRANCHISEE | Register cinema (201) |
| GET | `/api/v1/franchisee/cinema-agenda/cinemas/:cinemaId/agendas` | FRANCHISEE | Weekly agenda |
| POST | `/api/v1/franchisee/cinema-agenda/cinemas/:cinemaId/collections` | FRANCHISEE | Start collection (202) — body accepts optional `forceAi` |
| GET | `/api/v1/franchisee/cinema-agenda/collections/:runId` | FRANCHISEE | Poll run — response includes `extractionLayer`, `templateVersion`, `forceAi`, `sourceUrl` |
| PUT | `/api/v1/franchisee/cinema-agenda/cinemas/:cinemaId/agendas` | FRANCHISEE | Save reviewed agenda |
| PATCH | `/api/v1/franchisee/cinema-agenda/agendas/:agendaId/status` | FRANCHISEE | Finalize agenda |
| GET | `/api/v1/admin/cinema-agenda/cinemas/:cinemaId/extraction-template` | SUPER_ADMIN | Inspect active template (`?cityId=`) |
| DELETE | `/api/v1/admin/cinema-agenda/cinemas/:cinemaId/extraction-template` | SUPER_ADMIN | Invalidate active template (204, `?cityId=`) |

Admin cinema-agenda routes mirror franchisee list/register/agenda/collection endpoints under `/api/v1/admin/cinema-agenda/*`.

## Guide assistant — conversational guide (`GuideAssistantAdminController`, SUPER_ADMIN)
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/admin/guide-assistant/test` | Run a message through the conversational guide for a city (`{ citySlug, message, conversationId? }`) → `{ conversationId, reply: { text, suggestions, isFallback }, debug }`. Own `@Throttle` (20/min prod, 60/min dev) |

The public/channel entrypoint (`HandleIncomingMessageUseCase` behind `MessagingChannelPort`) exists but has **no HTTP controller yet** — only the `LOCAL_TEST` adapter and this admin console exercise it. Reasons: `GUIDE_ASSISTANT_CITY_NOT_FOUND` (404), `GUIDE_ASSISTANT_CITY_INACTIVE` (400), `GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND` (404), `GUIDE_ASSISTANT_MESSAGE_DUPLICATED` (replayed reply), `GUIDE_ASSISTANT_RATE_LIMITED` (429), `GUIDE_ASSISTANT_SEARCH_UNAVAILABLE` (503).

## Conventions
- **Response shape:** controllers return the payload directly — the `{ data, timestamp }` envelope was deliberately deferred (decision task 002). The admin BFF (`api-client.ts`) and E2E consume this shape.
- **Pagination:** shared `PaginationQueryDto` (`backend/src/common/pagination/`) on list endpoints.
- **Validation:** global `ValidationPipe` (whitelist + forbidNonWhitelisted + transform); DTOs per module in `infra/*.dto.ts` (class-validator).
- **Errors:** module reason codes mapped to HTTP status in controllers (108 codes across 12 files).
- **Rate limit:** global 60 req/min; per-route `@Throttle` on auth and checkout. `THROTTLE_DISABLED` for Playwright/load tests only.
- **City context:** `X-City-Context` header required by `CityContextGuard` routes; the admin `api-client` attaches it automatically on `/v1/establishments*`, `/v1/billing/establishments*`, `/v1/billing/checkout-sessions*`. Reasons `CITY_CONTEXT_REQUIRED`, `CITY_INACTIVE`.
- **Consumers:** the admin never calls the API from the browser — Server Actions + server-only `api-client.ts` with httpOnly cookies; a 401 clears cookies and redirects to `/login?error=session`. The PWA consumes public endpoints directly from RSC.
