/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';

import {
  TaxonomyOverviewCards,
  type TaxonomyOverviewMetrics,
} from './taxonomy-overview-cards';

const baseMetrics: TaxonomyOverviewMetrics = {
  categories: {
    total: 42,
    rootCount: 6,
    subcategoryCount: 36,
  },
  attributes: {
    total: 18,
  },
  synonyms: {
    total: 127,
  },
  curation: {
    pendingCount: 0,
  },
};

describe('TaxonomyOverviewCards', () => {
  it('renders four navigable metric cards with aria-labels', () => {
    render(<TaxonomyOverviewCards metrics={baseMetrics} />);

    expect(
      screen.getByRole('link', {
        name: /Categorias ativas: 42\. 6 raízes e 36 subcategorias\. Ir para Categorias ativas/i,
      }),
    ).toHaveAttribute('href', '/taxonomia/categorias');
    expect(
      screen.getByRole('link', {
        name: /Atributos ativos: 18\. Ir para Atributos ativos/i,
      }),
    ).toHaveAttribute('href', '/taxonomia/atributos');
    expect(
      screen.getByRole('link', {
        name: /Sinônimos: 127\. Ir para Sinônimos/i,
      }),
    ).toHaveAttribute('href', '/taxonomia/sinonimos');
    expect(
      screen.getByRole('link', {
        name: /Pendências de curadoria: 0\. baixa confiança ou STALE\. Ir para Pendências curadoria/i,
      }),
    ).toHaveAttribute('href', '/taxonomia/curadoria');
  });

  it('applies warning-highlight styling when curation has pending items', () => {
    render(
      <TaxonomyOverviewCards
        metrics={{
          ...baseMetrics,
          curation: {
            pendingCount: 23,
            subtitle: 'baixa confiança ou STALE',
          },
        }}
      />,
    );

    const pendingLink = screen.getByRole('link', {
      name: /Pendências de curadoria: 23/i,
    });

    expect(pendingLink.className).toContain('admin-stat-card-link');
    expect(screen.getByText(/requer atenção/i)).toHaveClass('sr-only');
  });

  it('has no critical axe violations', async () => {
    const { container } = render(
      <TaxonomyOverviewCards
        metrics={{
          ...baseMetrics,
          curation: { pendingCount: 23 },
        }}
      />,
    );

    const results = await axe.run(container);
    expect(results.violations.filter((item) => item.impact === 'critical')).toEqual(
      [],
    );
  });
});
