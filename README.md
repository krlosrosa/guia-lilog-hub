# Guia Comercial — monorepo

Fundação técnica (task `001-tech-fundacao-monorepo`): três packages sem npm workspaces.

| Package | Stack | Dev port |
|---------|--------|----------|
| `backend/` | NestJS 11 + Drizzle | 3002 (`nest start --watch`) |
| `admin/` | Next.js 16 | 3000 |
| `pwa/` | Next.js 16 (vitrine pública) | 3003 |

## Pré-requisitos

- Node.js 24+ (Dockerfiles usam `node:24-alpine`)
- **Postgres e Redis externos** — não são provisionados por este repositório. Copie os templates de env:

```bash
cp backend/.env.local.example backend/.env.local
cp admin/.env.local.example admin/.env.local
cp pwa/.env.local.example pwa/.env.local
```

Ajuste `DATABASE_URL` e `REDIS_URL` no `backend/.env.local` para suas instâncias.

Os scripts `npm run db:migrate` e `npm run db:seed` (em `backend/`) carregam automaticamente `.env.local` (fallback `.env`) via `scripts/load-env.mjs`.

`npm run start:dev` no backend (e `npm run dev` na raiz via Procfile) executa **`db:migrate` automaticamente** antes de subir o Nest — migrations pendentes são aplicadas de forma idempotente.

Para UAT containerizado, copie também `*.env.uat.example` → `.env.uat` em cada package.

Para produção (Portainer + Traefik + Cloudflare), siga o runbook [`docs/deploy-portainer-cloudflare.md`](docs/deploy-portainer-cloudflare.md) e copie `*.env.prod.example` → `.env.prod`.

## Após pull / nova feature com migration

Features que adicionam tabelas (ex.: `004-feat-cadastro-gerenciamento-franqueado` → migration `0002_franchisees`) exigem schema atualizado no Postgres.

| Sintoma | Causa provável | Ação |
|---------|----------------|------|
| HTTP **500** em `/franqueados` no admin; erro em `api-client.ts` → `parseJsonResponse` | Tabelas `franchise.franchisees` / `franchise.franchisee_cities` ausentes | `npm --prefix backend run db:migrate` |
| Smoke falha em `db:check-schema` | Mesma causa | Rodar migrate acima |

No fluxo normal (`npm run dev`), o migrate roda sozinho via `prestart:dev`. Após `git pull` com novas migrations, reinicie o backend ou rode migrate manualmente uma vez.

Validação opcional: `npm --prefix backend run db:check-schema` (também integrado ao `npm run smoke` quando `backend/.env.local` existe).

## Comandos (raiz)

```bash
npm run install:all   # root + backend + admin + pwa
npm run dev           # foreman: 3 apps em paralelo
npm run ci:lint
npm run ci:typecheck
npm run ci:test
npm run ci:build
npm run uat           # docker compose uat (precisa Docker + .env.uat)
npm run uat:down
npm run prod          # docker compose prod (Traefik + Cloudflare — ver docs/deploy-portainer-cloudflare.md)
npm run prod:down
npm run smoke         # install + ci:* (+ uat se Docker disponível)
```

`SKIP_UAT=1 npm run smoke` pula subida do compose quando Docker não estiver disponível.

## Verificação da Fundação

O script `scripts/smoke-foundation.mjs` (`npm run smoke`) cobre os critérios de `tasks/001-tech-fundacao-monorepo/techspec.md`:

1. `install:all` nos três packages
2. Aviso se env externo ausente (Postgres/Redis)
3. `ci:lint`, `ci:typecheck`, `ci:test`, `ci:build`
4. Opcional: `uat` + `uat:down` quando Docker e `.env.uat` existirem

Healthchecks: `GET /api/health/live` em backend, admin e pwa.

## Checkout hospedado Asaas — desenvolvimento local

O sandbox Asaas **não aceita** callbacks em `http://*.localhost:3000` (nem com HTTPS local). Para testar o ciclo completo redirect → callback → webhook fora do E2E com stub:

1. Suba admin + backend com `APP_PUBLIC_BASE_DOMAIN` apontando para o domínio público do túnel (ex.: `dev.seudominio.com`).
2. Use um túnel HTTPS com **domínio curinga** para subdomínios de cidade, por exemplo:
   - [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) (`cloudflared tunnel --url http://localhost:3000`) com DNS `*.dev.seudominio.com`
   - [ngrok](https://ngrok.com/) com reserva de domínio wildcard (plano pago) ou um hostname fixo por cidade
3. Configure `/etc/hosts` (ou DNS real) para que `{cidade}.dev.seudominio.com` resolva para o túnel — o admin usa subdomínio por cidade (`bauru.guia.local` em dev local; em túnel, espelhe o padrão `{slug}-{uf}.dev.seudominio.com`).
4. Mantenha `ASAAS_BASE_URL` e `ASAAS_API_KEY` **somente no backend**; o admin redireciona via URL devolvida pela API após allowlist.

Para E2E automatizado, use webhooks simulados conforme `admin/e2e/billing/README.md` (`ASAAS_WEBHOOK_TOKEN`); o stub HTTP em `localhost:8484` é opcional quando o backend aponta para sandbox real.

## Git hooks

`lefthook` — pre-commit lint por package; pre-push `vitest run`. Instalado via `npm run prepare`.
