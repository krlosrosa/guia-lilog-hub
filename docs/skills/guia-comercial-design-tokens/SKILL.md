# guia-comercial-design-tokens (L3)

Design tokens do app **admin** — Guia Comercial. Bootstrap greenfield alinhado a shadcn/ui **new-york**, primária **zinc neutra**, WCAG **AA**.

## Paleta

| Token | Valor | Uso |
|---|---|---|
| `color.primary.default` | `#18181b` | Botões primários, ênfase |
| `color.primary.foreground` | `#fafafa` | Texto sobre primária |
| `color.surface.default` | `#ffffff` | Cards, formulários |
| `color.text.primary` | `#09090b` | Títulos e corpo |
| `color.semantic.success` | `#16a34a` | Status ativo |
| `color.semantic.error` | `#dc2626` | Erros de formulário/login |

## Tipografia

- **Sans:** Inter + system stack (`fontFamily.sans`)
- Escala Tailwind padrão (`text-sm` … `text-2xl`)

## Motion

- Micro-interações: `duration.fast` (150ms) – `duration.slow` (250ms)
- Respeitar `prefers-reduced-motion` na implementação

## Contrato vivo

Formulários: label visível, `aria-invalid` em erro, mensagem associada via `aria-describedby`.  
Listagens: DataTable shadcn (não `<table>` hand-rolled).  
Status cidade: Badge tinted (ativa/inativa).

Fonte canônica: `tokens.json`.
