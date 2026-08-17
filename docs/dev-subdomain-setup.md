# Desenvolvimento local com subdomínio por cidade

A área do dono de estabelecimento resolve a **cidade ativa** a partir do hostname da requisição (RF01). Em produção, cada cidade usa um subdomínio (ex.: `bauru.guia.com.br`). Em desenvolvimento local, simule isso com entradas no arquivo hosts e uma cidade seed com `hostname` configurado.

## Pré-requisitos

- Backend rodando (padrão: `http://localhost:3002/api`)
- Admin rodando (padrão: `http://localhost:3000`)
- Banco seedado com pelo menos uma cidade ativa e `hostname` definido

## 1. Configurar `/etc/hosts` (ou equivalente no Windows)

Adicione uma linha apontando o subdomínio local para o loopback:

```text
127.0.0.1  bauru.guia.local
```

**Alternativa sem editar hosts:** em dev, `{slug}.localhost` (ex.: `huga.localhost:3000`) resolve automaticamente para `127.0.0.1` nos browsers modernos. O backend mapeia `{slug}.localhost` → cidade ativa com o mesmo `slug` (somente fora de produção).

**Windows:** edite `C:\Windows\System32\drivers\etc\hosts` como administrador.

**macOS / Linux:** edite `/etc/hosts` com `sudo`.

## 2. Seed da cidade

Garanta que a cidade de teste tenha `hostname = bauru.guia.local` (ou o host que você configurou). Após `npm run db:seed` na raiz do monorepo, confira no Super Admin ou diretamente via API:

```http
GET /api/v1/cities/by-hostname/bauru.guia.local
```

Resposta esperada (envelope do backend):

```json
{
  "city": {
    "id": "<uuid>",
    "name": "Bauru",
    "stateCode": "SP",
    "slug": "bauru",
    "hostname": "bauru.guia.local"
  }
}
```

## 3. Variáveis de ambiente

### Admin (`admin/.env.local`)

```env
BACKEND_BASE_URL=http://localhost:3002/api
BACKEND_ORIGIN=http://localhost:3002
APP_PUBLIC_ORIGIN=http://bauru.guia.local:3000
```

Use o mesmo host configurado no seed para `APP_PUBLIC_ORIGIN` quando testar OAuth e redirects (task 10).

### Backend (`backend/.env.local`)

Para checkout hospedado (Asaas), as URLs de retorno usam o `hostname` da cidade + `APP_PUBLIC_BASE_DOMAIN`. Em dev com hosts `*.guia.local`, inclua a **porta do admin** na variável:

```env
APP_PUBLIC_BASE_DOMAIN=guia.local:3000
```

Isso gera callbacks como `http://bauru.guia.local:3000/assinaturas/checkout/sucesso?session=...`. Em UAT/produção, use o domínio público **sem porta** (ex.: `exemplo.com.br`).

## 4. Acessar a área do dono

1. Abra `http://bauru.guia.local:3000/entrar` (landing — task 10).
2. O proxy/middleware resolve o hostname e grava o cookie httpOnly `city_context` com o UUID da cidade.
3. Requests autenticados para `/v1/establishments/*` enviam o header `X-City-Context` com esse UUID.

## Fallback sem hostname (RF02)

Se você acessar `http://localhost:3000` (sem subdomínio mapeado), o hostname não resolve. Nesse caso:

- O cookie `city_context` **não** é definido automaticamente.
- Use `/selecionar-cidade` para escolher manualmente entre as cidades ativas (`GET /v1/cities/public`) — implementação completa na task 10.

## Verificação rápida

| Cenário | URL | Cookie `city_context` |
|---|---|---|
| Hostname mapeado + seed OK | `http://bauru.guia.local:3000/entrar` | Definido após passagem pelo proxy |
| Dev `{slug}.localhost` (slug ativo) | `http://huga.localhost:3000/entrar` | Definido após passagem pelo proxy |
| Host desconhecido | `http://localhost:3000/entrar` | Ausente — usar seletor |
| Cidade inativa / inexistente | host sem match na API | Ausente — 404 no by-hostname |

## Troubleshooting

- **Cookie não aparece:** confirme que a rota está no matcher de `admin/src/proxy.ts` e que o backend responde 200 no by-hostname.
- **Header ausente nas APIs:** o `apiClient` só envia `X-City-Context` em paths `/v1/establishments`; verifique o cookie no DevTools (Application → Cookies).
- **Tema zinc no lugar do teal:** confirme que a página está dentro de `(establishment-owner)/` com `OwnerThemeProvider` (`data-theme="owner"`).
- **Login Google cai em `?error=oauth` após trocar de host:** em dev com `E2E_MOCK_GOOGLE=true`, o fluxo mock deve permanecer no mesmo subdomínio (ex.: `sao-paulo.localhost:3000`). Confirme `OAUTH_STATE_SECRET` definido em `admin/.env.local`.
- **`sao-paulo.localhost` não resolve cidade:** crie ou ative uma cidade com slug `sao-paulo` (o backend mapeia `{slug}.localhost` → slug em dev). Os E2E criam essa cidade automaticamente via Super Admin quando ausente.
- **Callback canônico em produção:** registre apenas a URL apex (`https://app.guia.com.br/api/auth/google/callback`) no Google Cloud Console; o `state` assinado transporta o subdomínio de retorno.

## Testes E2E (OAuth por subdomínio)

Pré-requisitos em `admin/.env.local`:

```env
E2E_MOCK_GOOGLE=true
OAUTH_STATE_SECRET=<min-32-chars>
```

Com admin (`:3000`) e backend (`:3002`) rodando:

```bash
cd admin
npm run test:e2e -- --project=establishment-owner -g "E2E-012"
```

Cenários cobertos (`establishment-owner.spec.ts`):

| ID | Cenário |
|---|---|
| E2E-012-01 | Login mock em `sao-paulo.localhost:3000` sem navegar por `localhost:3000` |
| E2E-012-02 | Chip exibe São Paulo mesmo com cookie `city_context` de outra cidade |
| E2E-012-03 | `localhost:3000/entrar` com cookie residual redireciona para `/selecionar-cidade` |
| E2E-012-04 | Callback com `state` inválido exibe alerta de erro em `/entrar` |

O `baseURL` fixo do Playwright (`playwright.config.mjs`) não impede hosts arbitrários: os specs usam `browser.newContext({ baseURL: 'http://sao-paulo.localhost:3000' })` para navegação absoluta por subdomínio.

## OAuth Google em produção

O Google exige **match exato** do `redirect_uri` — não aceita wildcard de subdomínio. Configure um callback **canônico** único por ambiente:

| Ambiente | Exemplo `GOOGLE_OAUTH_REDIRECT_URI` |
|---|---|
| Produção | `https://app.guia.com.br/api/auth/google/callback` |

Registre exatamente essa URL no [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials → OAuth client.

O fluxo funciona assim:

1. O usuário inicia o login em `https://sao-paulo.guia.com.br/entrar`.
2. O `state` assinado transporta `cityId` e `returnOrigin` (subdomínio da cidade).
3. O Google redireciona para o host canônico (`app.guia.com.br`).
4. Após autenticação, o callback valida o `state` e redireciona de volta ao subdomínio da cidade.

Para cookies de sessão funcionarem entre subdomínios, defina em produção:

```env
SESSION_COOKIE_DOMAIN=.guia.com.br
GOOGLE_OAUTH_REDIRECT_URI=https://app.guia.com.br/api/auth/google/callback
OAUTH_STATE_SECRET=<random-32+-chars>
```

Em desenvolvimento local, **não** defina `SESSION_COOKIE_DOMAIN` — cookies permanecem host-only e o mock OAuth roda inteiramente no subdomínio da cidade.
