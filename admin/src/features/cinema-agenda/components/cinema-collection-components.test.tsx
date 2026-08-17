/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  CINEMA_COLLECTION_AI_UNAVAILABLE_REASON,
  CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON,
  CINEMA_COLLECTION_NO_SESSIONS_REASON,
  CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_COLLECTION_URL_INVALID_REASON,
  CINEMA_COLLECTION_URL_UNREACHABLE_REASON,
} from '~/features/cinema-agenda/cinema-agenda-reason-messages';
import { CollectionErrorAlert, mapFailureReasonToVariant } from '~/features/cinema-agenda/components/collection-error-alert';
import { SourceBadge } from '~/features/cinema-agenda/components/source-badge';
import { ExtractionLayerBadge } from '~/features/cinema-agenda/components/extraction-layer-badge';
import { ProposedTemplateBanner } from '~/features/cinema-agenda/components/proposed-template-banner';

describe('SourceBadge', () => {
  it('renders distinguishable labels for ai, human and missing', () => {
    render(
      <div>
        <SourceBadge variant="ai" />
        <SourceBadge variant="human" />
        <SourceBadge variant="missing" />
      </div>,
    );

    expect(screen.getByText('IA')).toBeInTheDocument();
    expect(screen.getByText('Você')).toBeInTheDocument();
    expect(screen.getByText('Vazio')).toBeInTheDocument();
  });
});

describe('ExtractionLayerBadge', () => {
  it('renders readable labels for deterministic and AI layers', () => {
    render(
      <div>
        <ExtractionLayerBadge layer="TEMPLATE" templateVersion={2} />
        <ExtractionLayerBadge layer="LLM" forceAi />
      </div>,
    );

    expect(screen.getByText('Template · v2')).toBeInTheDocument();
    expect(screen.getByText('IA (recoleta forçada)')).toBeInTheDocument();
  });
});

describe('CollectionErrorAlert', () => {
  const baseProps = {
    weekStart: '2026-08-11',
    cityId: 'city-1',
    cinemaId: 'cinema-1',
  };

  it.each([
    [CINEMA_COLLECTION_URL_INVALID_REASON, 'URL inválida'],
    [CINEMA_COLLECTION_URL_UNREACHABLE_REASON, 'URL inacessível'],
    [CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON, 'Conteúdo não reconhecido'],
    [CINEMA_COLLECTION_NO_SESSIONS_REASON, 'Nenhuma sessão nesta semana'],
    [CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON, 'Link não é programação semanal'],
    [CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON, 'Limite mensal atingido'],
    [CINEMA_COLLECTION_AI_UNAVAILABLE_REASON, 'Extração indisponível'],
  ] as const)('renders variant %s with role=alert', (variant, title) => {
    render(<CollectionErrorAlert variant={variant} {...baseProps} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(title)).toBeInTheDocument();
  });

  it('shows manual registration action for no-sessions variant', () => {
    render(
      <CollectionErrorAlert
        variant={CINEMA_COLLECTION_NO_SESSIONS_REASON}
        {...baseProps}
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Cadastrar manualmente' }),
    ).toHaveAttribute('href', '/agenda-cinema/cinema-1/revisao?cidade=city-1&semana=2026-08-11');
  });

  it('maps NOT_A_PROGRAMMING failure reason to alert variant', () => {
    expect(mapFailureReasonToVariant(CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON)).toBe(
      CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON,
    );
  });
});

describe('ProposedTemplateBanner', () => {
  it('renders candidate summary and action buttons with accessible status role', () => {
    render(
      <ProposedTemplateBanner
        proposed={{
          templateId: 'template-1',
          version: 1,
          selfCheckScore: 0.82,
          filmsCount: 2,
          sessionsCount: 4,
        }}
        pending={false}
        errorMessage={null}
        onApprove={() => undefined}
        onReject={() => undefined}
      />,
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText(/Padrão candidato encontrado/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprovar padrão' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rejeitar padrão' })).toBeInTheDocument();
  });
});
