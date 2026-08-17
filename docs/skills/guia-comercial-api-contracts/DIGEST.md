<!-- ~tokens: 1100 -->
# guia-comercial-api-contracts DIGEST
<!-- updated:2026-08-15 -->

**146 endpoints / 24 controllers.** Global prefix `api`; `v1` hardcoded in controller paths — **NestJS versioning NOT enabled**. Swagger `/docs` (non-prod). Helmet on. **`enableCors` never called** despite `CORS_ORIGINS` being required — admin BFF is server-to-server.

Global guards in order: `AppThrottlerGuard` → `JwtAuthGuard` → `RolesGuard`. `@Public` opts out; `@RequireRoles` sets roles; **no decorator = any authenticated user**. Extra: `CityContextGuard` (establishments, owner billing, reviews), `AsaasWebhookGuard`, `AuthGuard('local')` on login, `@Throttle` on auth + checkout.

By role: public 8 · SUPER_ADMIN 77 · FRANCHISEE 43 · ESTABLISHMENT_OWNER 33 · any-auth 1.

## Surface by area
- **Auth** `/v1/auth/{login,google}` public+throttled, `/logout`, `/change-password` (SUPER_ADMIN,FRANCHISEE). `/api/health/live` public.
- **Cities** `/v1/cities` CRUD + `/:id/status` (SUPER_ADMIN); `/v1/cities/public`, `/v1/cities/by-hostname/:host` public.
- **Franchisees** `/v1/franchisees` CRUD + `/:id/status` + `/:id/cities` link/swap/unlink (SUPER_ADMIN); portal `/v1/franchisee/me`, GET/PUT `/v1/franchisee/wallet` (enables split).
- **Owners** GET/PATCH `/v1/establishment-owner/me`.
- **Establishments** (OWNER + city context) `/v1/establishments` list/create/detail, `/:id/taxonomy`, tab PATCHes `identity|profile|hours|contact`, `/:id/status`, media presign + PUT/DELETE cover/logo, POST/DELETE photos. `profile` sets `category_source=OWNER` and triggers reindex.
- **Public** `GET /v1/cities/:citySlug/establishments` (showcase, returns `coverUrl` never keys), `GET /v1/media/{*path}`, `PUT /v1/media/upload?token=`.
- **Reviews** (OWNER + city context) list, `/summary`, reply POST/PATCH/DELETE, `/report`.
- **Billing owner** `/v1/billing/establishments/:id/{overview,checkout-preview,invoices}`, POST `/checkout-sessions` (`intent: BASE_SUBSCRIPTION|MODULE|SERVICE`; `PAYMENT_METHOD_CHANGE` → 400), POST `/v1/billing/subscriptions/:id/checkout-sessions` (no body), GET `/v1/billing/checkout-sessions/:id` (`checkoutUrl` **only while PENDING**), DELETE `/v1/billing/subscriptions/:id`. **No card token or payer IP ever in bodies.** Out-of-scope session → **404 `CHECKOUT_SESSION_NOT_FOUND`** (not an existence oracle); scope checked on ownerId **and** cityId. Create 5/min prod, poll 40/min. Removed in 013 (now 404): `POST …/subscription`, `PUT …/payment-method`, `POST …/modules`, `POST …/services`, `GET …/invoices/:id/pix`.
- **Billing admin** `/v1/billing/cities/prices`, GET/PUT `/v1/billing/cities/:cityId/price`, catalog GET/POST/PATCH (**GET also OWNER**), `/v1/billing/pendencies/wallets`.
- **Billing franchisee** `/v1/franchisee/commissions`, `/commissions/summary`, `/clients`.
- **Webhook** `POST /v1/billing/webhooks/asaas` — `@Public` + guard, header `asaas-access-token`, idempotent by `asaas_event_id`, BullMQ 5 attempts backoff, dispatch by **event family** (only `PAYMENT_*` needs `body.payment`).
- **Discovery** `POST /v1/admin/discovery/index/backfill`, `GET /index/status`, `POST /search` (natural language; returns similarity + final score + per-signal breakdown; `DISCOVERY_NO_RELEVANT_RESULTS` below threshold).
- **Taxonomy** 3 scopes, same shape: global SUPER_ADMIN `/v1/admin/discovery/taxonomy` (13 eps, no `/overview` no `/activation`); per-city SUPER_ADMIN `/v1/admin/discovery/cities/:cityId/taxonomy` (17); per-city FRANCHISEE `/v1/franchisee/discovery/taxonomy` (17). Sub-paths: `/overview`, categories & attributes CRUD + `/status` + `/activation`, `/attributes/:id/categories`, synonyms GET/POST/DELETE.
- **Curation** `/v1/admin/discovery/curation` + `/v1/franchisee/discovery/curation`: GET `/establishments`, GET/PUT `/establishments/:id` (PUT → `source=OWNER`, confidence HIGH, drops AI attrs, marks index STALE).
- **Marketing admin** agents GET/POST/PUT/`:id/status`/`reorder`, `PUT /agent-versions` (immutable), `PUT /global-instructions`.
- **Marketing franchisee** `/v1/franchisee/marketing/`: `agents`, GET/PUT `brand-profile`, sessions POST + `/answers` + GET + GET/PATCH `/review` + POST `/generate` (requires READY), posts `/refine`, `/images/retry`, `/images/status`, campaigns list/detail/delete, post delete.
- **Guide assistant** (SUPER_ADMIN) `POST /v1/admin/guide-assistant/test` `{ citySlug, message, conversationId? }` → `{ conversationId, reply{text,suggestions,isFallback}, debug }`; own throttle 20/min prod, 60 dev. Channel entrypoint (`HandleIncomingMessageUseCase` behind `MessagingChannelPort`) has **no HTTP controller yet** — only `LOCAL_TEST` adapter + this console. Reasons `GUIDE_ASSISTANT_{CITY_NOT_FOUND 404,CITY_INACTIVE 400,CONVERSATION_NOT_FOUND 404,MESSAGE_DUPLICATED replay,RATE_LIMITED 429,SEARCH_UNAVAILABLE 503}`.

## Conventions
Controllers return payload **directly** — no `{data,timestamp}` envelope (deferred, task 002). Shared `PaginationQueryDto`. Global `ValidationPipe` whitelist+forbidNonWhitelisted+transform; DTOs in `infra/*.dto.ts`. 108 reason codes across 12 files mapped to HTTP in controllers. Global 60 req/min; `THROTTLE_DISABLED` for Playwright/load only. `X-City-Context` header auto-attached by admin `api-client` on `/v1/establishments*`, `/v1/billing/establishments*`, `/v1/billing/checkout-sessions*`; reasons `CITY_CONTEXT_REQUIRED`, `CITY_INACTIVE`. Admin never calls API from browser (Server Actions + server-only client, httpOnly cookies, 401 → `/login?error=session`); PWA hits public endpoints from RSC.
