import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';

import { Button } from '~/components/ui/button';
import {
  CINEMA_COLLECTION_AI_UNAVAILABLE_REASON,
  CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON,
  CINEMA_COLLECTION_NO_SESSIONS_REASON,
  CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_COLLECTION_URL_INVALID_REASON,
  CINEMA_COLLECTION_URL_UNREACHABLE_REASON,
} from '~/features/cinema-agenda/cinema-agenda-reason-messages';
import { buildCinemaAgendaQueryString } from '~/features/cinema-agenda/load-cinema-agenda-context';
import { cn } from '~/lib/utils';

export type CollectionErrorVariant =
  | typeof CINEMA_COLLECTION_URL_INVALID_REASON
  | typeof CINEMA_COLLECTION_URL_UNREACHABLE_REASON
  | typeof CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON
  | typeof CINEMA_COLLECTION_NO_SESSIONS_REASON
  | typeof CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON
  | typeof CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON
  | typeof CINEMA_COLLECTION_AI_UNAVAILABLE_REASON;

type CollectionErrorAlertProps = {
  variant: CollectionErrorVariant;
  sourceUrl?: string | null;
  weekStart: string;
  cityId: string;
  cinemaId: string;
  quotaUsed?: number;
  quotaLimit?: number;
  onRetry?: () => void;
  className?: string;
};

function manualReviewHref(cityId: string, weekStart: string, cinemaId: string) {
  return `/agenda-cinema/${cinemaId}/revisao?${buildCinemaAgendaQueryString(cityId, weekStart)}`;
}

function collectionHref(cityId: string, weekStart: string, cinemaId: string) {
  return `/agenda-cinema/${cinemaId}/coletar?${buildCinemaAgendaQueryString(cityId, weekStart)}`;
}

export function mapFailureReasonToVariant(
  reason: string | null | undefined,
): CollectionErrorVariant | null {
  switch (reason) {
    case CINEMA_COLLECTION_URL_INVALID_REASON:
    case CINEMA_COLLECTION_URL_UNREACHABLE_REASON:
    case CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON:
    case CINEMA_COLLECTION_NO_SESSIONS_REASON:
    case CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON:
    case CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON:
    case CINEMA_COLLECTION_AI_UNAVAILABLE_REASON:
      return reason;
    default:
      return null;
  }
}

export function CollectionErrorAlert({
  variant,
  sourceUrl,
  weekStart,
  cityId,
  cinemaId,
  quotaUsed,
  quotaLimit,
  onRetry,
  className,
}: CollectionErrorAlertProps) {
  const manualHref = manualReviewHref(cityId, weekStart, cinemaId);
  const retryHref = collectionHref(cityId, weekStart, cinemaId);

  const content = (() => {
    switch (variant) {
      case CINEMA_COLLECTION_URL_INVALID_REASON:
        return {
          title: 'URL inválida',
          tone: 'destructive' as const,
          description:
            'Informe uma URL válida (http ou https) apontando para a página de programação do cinema.',
          primary: { label: 'Tentar outro link', href: retryHref },
          secondary: { label: 'Cadastrar manualmente', href: manualHref },
        };
      case CINEMA_COLLECTION_URL_UNREACHABLE_REASON:
        return {
          title: 'URL inacessível',
          tone: 'destructive' as const,
          description: sourceUrl
            ? `Não foi possível acessar ${sourceUrl}. Verifique se o link está correto e se a página está no ar.`
            : 'Não foi possível acessar a página de programação. Verifique se o link está correto e se a página está no ar.',
          primary: { label: 'Tentar outro link', href: retryHref },
          secondary: { label: 'Cadastrar manualmente', href: manualHref },
        };
      case CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON:
        return {
          title: 'Conteúdo não reconhecido',
          tone: 'warning' as const,
          description:
            'A página foi acessada, mas não identificamos uma programação de cinema. Pode ser um link de filme individual ou um layout não suportado.',
          primary: { label: 'Cadastrar manualmente', href: manualHref },
          secondary: { label: 'Tentar outro link', href: retryHref },
        };
      case CINEMA_COLLECTION_NO_SESSIONS_REASON:
        return {
          title: 'Nenhuma sessão nesta semana',
          tone: 'neutral' as const,
          description:
            'A página foi lida, mas não encontramos sessões na semana selecionada. Tente outra URL ou mude a semana — páginas montadas por JavaScript costumam não expor a programação.',
          primary: { label: 'Cadastrar manualmente', href: manualHref },
          secondary: { label: 'Tentar outro link', href: retryHref },
        };
      case CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON:
        return {
          title: 'Link não é programação semanal',
          tone: 'warning' as const,
          description:
            'Este link não parece ser uma página de programação semanal, ou nenhuma sessão foi encontrada na semana selecionada. Confira se a semana está correta (seg–dom) — bilheterias como Velox mostram um dia por vez e precisam coincidir com a semana escolhida.',
          primary: { label: 'Cadastrar manualmente', href: manualHref },
          secondary: { label: 'Tentar outro link', href: retryHref },
        };
      case CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON:
        return {
          title: 'Limite mensal atingido',
          tone: 'neutral' as const,
          description:
            quotaUsed !== undefined && quotaLimit !== undefined
              ? `Sua cidade usou ${quotaUsed} de ${quotaLimit} coletas neste mês. O cadastro manual continua disponível.`
              : 'A cota mensal de coletas foi atingida. O cadastro manual continua disponível.',
          primary: { label: 'Cadastrar manualmente', href: manualHref },
          secondary: null,
        };
      case CINEMA_COLLECTION_AI_UNAVAILABLE_REASON:
        return {
          title: 'Extração indisponível',
          tone: 'destructive' as const,
          description:
            'A extração assistida está indisponível no momento. Tente novamente mais tarde ou cadastre manualmente.',
          primary: onRetry
            ? { label: 'Tentar novamente', onClick: onRetry }
            : { label: 'Tentar novamente', href: retryHref },
          secondary: { label: 'Cadastrar manualmente', href: manualHref },
        };
      default:
        return null;
    }
  })();

  if (!content) {
    return null;
  }

  const toneClasses =
    content.tone === 'destructive'
      ? 'border-destructive/30 bg-[var(--color-error-surface)] text-[var(--color-error-foreground)]'
      : content.tone === 'warning'
        ? 'border-[var(--color-warning-foreground)]/30 bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]'
        : 'border-border bg-card text-foreground';

  return (
    <section
      data-component="CollectionErrorAlert"
      data-variant={variant}
      role="alert"
      className={cn('rounded-xl border p-5', toneClasses, className)}
    >
      <h2 className="flex items-center gap-2 font-semibold">
        {content.tone === 'destructive' ? (
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
        ) : null}
        {content.title}
      </h2>
      <p className="mt-2 text-sm opacity-90">{content.description}</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        {'onClick' in content.primary && content.primary.onClick ? (
          <Button
            type="button"
            className="min-h-[44px]"
            onClick={content.primary.onClick}
          >
            {content.primary.label}
          </Button>
        ) : (
          <Button asChild className="min-h-[44px]">
            <Link href={content.primary.href ?? retryHref}>
              {content.primary.label}
            </Link>
          </Button>
        )}
        {content.secondary ? (
          <Button asChild variant="outline" className="min-h-[44px]">
            <Link href={content.secondary.href}>{content.secondary.label}</Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
