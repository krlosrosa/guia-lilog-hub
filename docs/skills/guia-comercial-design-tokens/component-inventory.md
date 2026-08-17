# Component Inventory — Guia Comercial Admin

| Componente | Origem | Status | Notas |
|---|---|---|---|
| Button | shadcn | implementado | variantes: default, secondary, outline, ghost, destructive |
| Input | shadcn | implementado | e-mail, texto |
| Label | shadcn | implementado | `htmlFor` obrigatório |
| Select | shadcn | implementado | UF (27 estados) |
| Card | shadcn | implementado | login shell, formulários |
| Alert | shadcn | implementado | erro login genérico, duplicidade |
| Badge | shadcn | implementado | status Ativa/Inativa |
| Table / DataTable | shadcn | implementado | listagem cidades e franqueados |
| Separator | shadcn | candidato | layout admin |
| DropdownMenu | shadcn | candidato | menu usuário / logout |

| Dialog | shadcn | implementado — feature 004 | modal senha temporária pós-cadastro; vínculo/troca de cidade |
| CopyButton | composição | implementado — feature 004 | copiar senha para clipboard |
| PercentInput | composição | implementado — feature 004 | taxa comissão 0–100% |
| CityLinkManager | composição | implementado — feature 004 | vínculos franqueado↔cidade (Trocar/Remover/Vincular) |
| FranchiseeShell | layout | implementado — feature 004 | header GC + avatar + área mínima franqueado |

| GoogleSignInButton | composição | implementado — feature 006 | OAuth Google; variant outline com logo oficial |
| CityContextChip | composição | implementado — feature 006 | badge cidade resolvida (subdomínio) |
| CitySelector | composição | implementado — feature 006 | fallback dropdown cidades ativas |
| EmptyState | composição | implementado — feature 006 | onboarding sem estabelecimentos; heading + CTA primário |
| EstablishmentOwnerShell | layout | implementado — feature 006 | header sticky + área autenticada |
| OwnerThemeProvider | tema | implementado — feature 006 | escopo CSS tokens establishment-owner |

| EstablishmentTabsStepper | composição | implementado — feature 006 | navegação por 4 grupos (Identidade, Mídia, Perfil do Negócio, Horário e Contato); variantes de estado por grupo: done, active, idle; dots pending/done/optional; pills horizontais no topo (`max-w-5xl`) |
| CompletionProgressBar | composição | implementado — feature 006 | resumo "N de 4 obrigatórias preenchidas" + barra de progresso; visível só quando cadastro incompleto |
| ImageDropzone | composição | implementado — feature 006 | upload capa/logo; estados vazio, preview, erro MIME/tamanho; teclado + aria-label |
| PhotoGalleryGrid | composição | implementado — feature 006 | grid thumbnails galeria (max 10) com remoção individual |
| BusinessHoursEditor | composição | implementado — feature 006 | horário por dia; múltiplos intervalos; toggle fechado |
| CompletionStatusBadge | composição | implementado — feature 006 | badge "Completo"/"Incompleto" na listagem, distinto do badge Ativo/Inativo |
| EstablishmentTable | composição | implementado — feature 006 | listagem dono: nome, categoria, endereço, cadastro, status, ações |
| EstablishmentNameForm | composição | implementado — feature 006 | criação RF13 — só nome + city read-only |

| CepInput | composição | candidato — feature 007 | Input com máscara 00000-000, consulta ViaCEP client-side, spinner interno, feedback success/error; variantes: default, loading, success, error |
| AddressMapPicker | composição | candidato — feature 007 | Wrapper Leaflet + OpenStreetMap; pin arrastável (drag + click); geocodificação Nominatim; variantes: approximate, adjusted, fallback; lazy import SSR-safe |
| CoordinatesReadout | composição | candidato — feature 007 | Exibição de lat/lng com 6 casas decimais + botão "Redefinir posição"; role="status" aria-live="polite" |

| InvoiceSummaryCard | composição | implementado — feature 011 | Resumo de itens contratados, próximo vencimento e transparência de split Asaas |
| CommissionStatCard | composição | implementado — feature 011 | Card de métrica financeira da franquia com indicador de variação percentual; `aria-label="[métrica]: [valor]"`, `role="status"` |
| AsaasWalletBadge | composição | implementado — feature 011 | Badge de status da subconta/carteira de repasse do franqueado (Conectada/Pendente); `role="status"`; fluxo de vínculo/edição do walletId |
| PricingCityTable | composição | implementado — feature 011 | Tabela de precificação da mensalidade base por cidade no Super Admin; variantes: default; ações por teclado nos botões de editar/definir preço |

| LoginErrorAlert | composição | implementado — fix 012 | Alerta de falha de login do dono a partir de `?error=`; variantes: `destructive` (única); estados: `oauth`, `login`, `config`, genérico (código desconhecido) e oculto (sem `error`); `role="alert"` herdado do `Alert` do shadcn, mensagem em português sem detalhe técnico, contraste `text-destructive` sobre superfície do tema owner |

| UnclaimedBadge | composição | candidato — feature 017 | Selo posse "Não reivindicado"; variant amber; texto obrigatório; admin leads + PWA listagem/ficha |
| ClaimCtaButton | composição | candidato — feature 017 | CTA reivindicação ficha PWA; teal gradient; min 48px; aria-label com nome estabelecimento |
| FranchiseeLeadsTable | composição | candidato — feature 017 | DataTable leads franqueado com filtros cidade/status e ações editar/remover |
| LeadBasicForm | composição | candidato — feature 017 | Form enxuto: cidade, nome, categoria, CEP/endereço/mapa, telefone/WhatsApp; variantes create/edit |
| ClaimSummaryCard | composição | candidato — feature 017 | Resumo pré-checkout reivindicação (estabelecimento + mensalidade cidade) |
| DuplicateSuggestionAlert | composição | candidato — feature 017 | Alerta duplicidade no auto-cadastro dono; role=alert; CTAs reivindicar vs continuar |
| ClaimProcessingState | composição | candidato — feature 017 | Estado pagamento processando pós-redirect Asaas; aria-busy |
| ClaimSuccessPanel | composição | candidato — feature 017 | Sucesso reivindicação + assinatura ativa + CTA completar perfil |
| UnclaimedInfoBanner | composição | candidato — feature 017 | Banner informativo ficha PWA ("perfil cadastrado pelo guia") |

| PwaHeader | composição | candidato — feature 018 | Header público PWA móvel com logo e chip de cidade resolvida por subdomínio |
| PwaBottomNav | composição | candidato — feature 018 | Barra de navegação inferior estilo PWA móvel nativo (Início, Buscar, Salvos) |
| PwaEstablishmentCard | composição | candidato — feature 018 | Card vertical de estabelecimento otimizado para celular (capa, badge de categoria, nome, endereço, status); variant `cards` |
| PwaEstablishmentListItem | composição | candidato — feature 018 | Item de lista compacta com thumbnail 80×80 à esquerda, nome, categoria e endereço truncado; variant `list` |
| ShowcaseFilterBar | composição | candidato — feature 018 | Barra com SearchInput + FilterSheetTrigger (badge filtros ativos) |
| FilterSheet | composição | candidato — feature 018 | Bottom sheet: categorias, aberto agora, ordenação; Limpar/Aplicar |
| CityNotFoundCard | composição | candidato — feature 018 | Estado de erro/404 para subdomínio/hostname não cadastrado no sistema |

| BrandProfileForm | composição | implementado — feature 019 | Form paleta de cores + nome marca do franqueado; color pickers com aria-label |
| BrandPalettePreview | composição | implementado — feature 019 | Preview visual da paleta salva; role=img |
| MarketingAgentCatalogGrid | composição | implementado — feature 019 | Grid catálogo de agentes; render dinâmico da API |
| MarketingAgentCatalogCard | composição | implementado — feature 019 | Card por agente (ícone, nome, descrição); link para onboarding |
| AgentOnboardingWizard | composição | implementado — feature 019 | Wizard 1 pergunta/tela; opções clicáveis + Outro; progress bar |
| OnboardingQuestionCard | composição | implementado — feature 019 | Card/radio por opção de resposta; min-h 56px; keyboard |
| OnboardingProgressBar | composição | implementado — feature 019 | Barra + "Pergunta N de M" + slot atual; role=progressbar |
| OnboardingReviewPanel | composição | implementado — feature 019 | Resumo editável + contexto auto + instrução IA opcional |
| OnboardingQuestionLoading | composição | implementado — feature 019 | Spinner entre perguntas adaptativas; aria-busy |
| MarketingRefinementPanel | composição | implementado — feature 019 | Chat refinamento pós-geração; chips atalho; versões; role=log |
| CampaignCompletePanel | composição | implementado — feature 019 | Conceito + lista de peças (feed/stories/reels) |
| PostTextVariationCards | composição | implementado — feature 019 | Variações de legenda com copiar; feed/story/reels |
| GeneratedImageGallery | composição | implementado — feature 019 | Galeria imagens IA; polling; download; loading/error |
| PostAiErrorState | composição | implementado — feature 019 | Erro geração imagem; texto preservado; retry |
| CampaignListCard | composição | implementado — feature 019 | Item listagem campanhas; badges Concluída/Rascunho; Abrir/Excluir |

| ReviewReputationSummary | composição | candidato — feature 023 | Bloco resumo: nota média (1 decimal), total, badge pendentes; estado neutro sem avaliações; `aria-label` na nota em estrelas |
| ReviewStarDistribution | composição | candidato — feature 023 | Barras horizontais 5→1 estrelas com contagem; leitura compacta estilo Google Meu Negócio |
| ReviewFilterBar | composição | candidato — feature 023 | Filtros: status resposta, nota, ordenação; preserva estado na paginação |
| ReviewCard | composição | candidato — feature 023 | Card avaliação: autor, data, estrelas, comentário, badge status (pendente/respondida/denúncia), ações responder/denunciar |
| ReviewOwnerReply | composição | candidato — feature 023 | Bloco resposta do gestor indentado; data publicação/edição; ações editar/remover |
| ReviewReplyForm | composição | candidato — feature 023 | Textarea + contador chars + aviso resposta pública; validação vazio/limite |
| ReviewReportDialog | composição | candidato — feature 023 | Modal denúncia: radio motivos + descrição opcional; aviso avaliação permanece visível |
| StarRatingDisplay | composição | candidato — feature 023 | Exibição read-only 1–5 estrelas com texto acessível equivalente (`role="img"` + aria-label) |

| CityMessagingChannelTable | composição | adiado — feature 024 | DataTable canais por cidade — **fora do protótipo e 1ª UI**; RF-08 permanece no PRD |
| MessagingChannelForm | composição | adiado — feature 024 | Form provedor/credenciais — **fora do protótipo e 1ª UI** |
| GuideAssistantTestChat | composição | implementado — feature 024 | Harness chat Super Admin; role=log aria-live=polite; seletor cidade; banner modo teste (info token); useTransition + Server Action |
| GuideSuggestionList | composição | implementado — feature 024 | Lista ordenada até 5 sugestões: nome + bairro + link perfil |
| GuideSuggestionListItem | composição | implementado — feature 024 | Item individual da lista; link externo descritivo com profileUrl |
| GuideAssistantDebugPanel | composição | implementado — feature 024 | Painel lateral debug: intent, effectiveQuery, similarity/score/sinais por item, threshold/pesos, avisos proximity/openNow/índice vazio; `<details>` nativo |
| GuideAssistantFallbackMessage | composição | implementado — feature 024 | Resposta honesta sem match; integra GuideCategorySuggestionChips quando fallback |
| GuideCategorySuggestionChips | composição | implementado — feature 024 | Badges categorias existentes na cidade com contagem (ex: Restaurantes (18)) |

| TaxonomyShell | layout | implementado — feature 026 | Sub-nav Taxonomia (Visão geral, Categorias, Atributos, Sinônimos, Curadoria); landmark `nav` + `aria-current="page"` |
| TaxonomyOverviewCards | composição | implementado — feature 026 | 4 métricas (categorias, atributos, sinônimos, pendências curadoria); variant `warning-highlight` quando há pendências; `aria-label` por card |
| TaxonomyCategoryTable | composição | implementado — feature 026 | DataTable hierárquica (indent, legacy_enum); sem tree widget |
| TaxonomyCategoryFormDialog | composição | implementado — feature 026 | Dialog CRUD categoria/subcategoria; estados create/edit/error |
| TaxonomyAttributeTable | composição | implementado — feature 026 | DataTable atributos + coluna categorias vinculadas |
| TaxonomyAttributeEditor | composição | implementado — feature 026 | Editor inline vínculo atributo↔categorias (checkboxes) |
| TaxonomySynonymTable | composição | implementado — feature 026 | DataTable sinônimos; tipo Categoria/Atributo + alvo |
| SemanticCurationTable | composição | implementado — feature 026 | Lista estabelecimentos p/ curadoria; filtros confiança/STALE |
| SemanticCurationDetail | composição | implementado — feature 026 | Split IA read-only + correção humana; aviso STALE |
| OriginBadge | composição | implementado — feature 026 | Origem IA vs Humano (OWNER); variant ai/human |
| ConfidenceBadge | composição | implementado — feature 026 | LOW/MEDIUM/HIGH confiança enriquecimento |
| IndexStatusBadge | composição | implementado — feature 026 | PENDING/INDEXED/STALE/FAILED índice semântico |
| TaxonomyPagination | composição | implementado — feature 026 | Paginação reutilizável das telas de taxonomia |
| TaxonomyStaleNotice | composição | implementado — feature 026 | Aviso pós-escrita de reindexação assíncrona; role=status |

| CityScopeSelector | composição | candidato — feature 027 | Seletor de cidade ativa no header do franqueado; restringe escopo de todas as ações; variantes: single-city (read-only), multi-city (select); `aria-describedby` explicando escopo |
| ScopeBadge | composição | candidato — feature 027 | Badge Global vs Local; variantes global (info), local (neutral-dark); texto obrigatório além da cor |
| CityActivationToggle | composição | candidato — feature 027 | Toggle ativar/desativar item global na cidade; `role="switch"` + `aria-checked`; somente para escopo Global |
| CityTaxonomyOverviewCards | composição | candidato — feature 027 | Métricas da taxonomia efetiva (global+local split); extensão de TaxonomyOverviewCards |
| FranchiseeTaxonomyShell | layout | candidato — feature 027 | TaxonomyShell no portal FRANCHISEE + CityScopeSelector persistente; reutiliza nav da 026 |

| CancelSubscriptionDialog | composição | candidato — feature 031 | Modal confirmação cancelamento assinatura base; consequências datadas, lista módulos cascata, motivo opcional (Select + Textarea); variantes default, loading, error, no-date; `role="dialog"`, focus trap, Esc fecha sem cancelar |
| CancelSubscriptionButton | composição | candidato — feature 031 | Ação destrutiva discreta no cartão assinatura; variant link/destructive-ghost; oculto em TRIAL/AWAITING_PRICING/CANCELED; `aria-haspopup="dialog"` |
| SubscriptionCanceledBanner | composição | candidato — feature 031 | Banner pós-cancelamento: data término + módulos encerrados; variant default; `role="status"` ou Alert success adjacente |

| CinemaAgendaShell | layout | implementado — feature 032 | Shell área Agenda de Cinema no portal franqueado; breadcrumb + nav item |
| CinemaListTable | composição | implementado — feature 032 | DataTable cinemas da cidade: status semana, filmes/sessões, última coleta, ações |
| WeekNavigator | composição | implementado — feature 032 | Navegação semanas seg–dom; prev/next/semana atual; aria-label nos botões; `?semana=` na URL |
| CollectionQuotaBadge | composição | implementado — feature 032 | Consumo coletas mensais (N/M); variant limit-reached; role=status |
| CinemaRegistrationForm | composição | implementado — feature 032 | Cadastro cinema: vínculo estabelecimento ou avulso; fieldset + radio labels |
| CollectionUrlForm | composição | implementado — feature 032 | URL programação + botão Coletar + fallback manual |
| CollectionProgressPanel | composição | implementado — feature 032 | Progresso coleta assíncrona; steps + barra; aria-live polite, aria-busy |
| CollectionErrorAlert | composição | implementado — feature 032 | Erros distinguíveis: URL, formato, sem sessões, quota, IA; role=alert |
| FilmReviewCard | composição | implementado — feature 032 | Bloco revisão por filme: pôster, metadados editáveis, sessões |
| FilmSessionGrid | composição | implementado — feature 032 | Grade editável sessões (dia, horário, sala, formato, preços); keyboard nav |
| SourceBadge | composição | implementado — feature 032 | Origem campo: IA / Você / Vazio; variant ai/human/missing (padrão OriginBadge 026) |
| RecollectionConfirmDialog | composição | implementado — feature 032 | Confirma substituição agenda revisada; focus trap Radix Dialog |
| PosterThumbnail | composição | implementado — feature 032 | Pôster coletado + placeholder; alt com título filme |
| AgendaStatusBadge | composição | implementado — feature 032 | Rascunho / Finalizada / Sem agenda |

| CinemaWeekNavigator | composição | implementado — feature 036 | Prev/next semana seg–dom; só semanas com agenda FINALIZED; aria-label; `?weekStart=` |
| CinemaSearchInput | composição | implementado — feature 036 | Busca título filme; combinable com filtros; label sr-only |
| CinemaFilterBar | composição | implementado — feature 036 | Chips dia (scroll) + cinema/formato/classificação/preço; client-side filter |
| FilterChip | composição | implementado — feature 036 | Chip toggle; variant default/active; min-h 36px |
| CinemaFilmGrid | composição | implementado — feature 036 | Grid 2 col mobile poster-forward; link para detalhe |
| CinemaFilmListItem | composição | implementado — feature 036 | Pôster à esquerda + info à direita; padrão PwaEstablishmentListItem |
| CinemaLayoutSwitcher | composição | implementado — feature 036 | Toggle Grade/Lista; aria-pressed |
| CinemaFilmCard | composição | implementado — feature 036 | Pôster + título + classificação + horários resumo + cinema; AgeRatingBadge |
| AgeRatingBadge | composição | implementado — feature 036 | L, 10, 12, 14, 16, 18; cor + texto WCAG |
| CinemaFilmHero | composição | implementado — feature 036 | Hero detalhe pôster grande |
| CinemaVenueBlock | composição | implementado — feature 036 | Nome/endereço cinema + link guia quando vinculado |
| CinemaSessionList | composição | implementado — feature 036 | Sessões agrupadas por dia |
| CinemaSessionRow | composição | implementado — feature 036 | Horário, sala, formato, preços, CTA Comprar (link externo) |
| CinemaPageClient | composição | implementado — feature 036 | Orquestra lista, filtros, semana e empty states da aba Cinema |

| GoogleMapsImportPanel | composição | candidato — feature 038 | Form colar URL Google Maps + dicas formatos aceitos; variantes default; estados default, submitting; `aria-describedby` formatos |
| ImportPreviewBanner | composição | candidato — feature 038 | Banner pós-parse: campos preenchidos + CID Google; variant success; `role="status"` |
| ImportProgressPanel | composição | candidato — feature 038 | Loading parse URL + Nominatim + dedup; checklist steps; `aria-live="polite"` `aria-busy="true"` |
| DuplicateBlockAlert | composição | candidato — feature 038 | Bloqueio duplicidade importação Maps; card estabelecimento existente; variant destructive; `role="alert"`; CTA abrir existente |

**Tema L3 adicional:** `tokens-establishment-owner.json` (teal + âmbar) — isolado do admin zinc.

Protótipo HTML instancia equivalentes visuais com `data-component="..."`.
