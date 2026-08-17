/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import type { ReactNode } from 'react';

const mockUsePathname = vi.fn(() => '/taxonomia');

vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { TaxonomyShell } from './taxonomy-shell';

describe('TaxonomyShell', () => {
  it('marks the active section with aria-current="page"', () => {
    mockUsePathname.mockReturnValue('/taxonomia/categorias');

    render(
      <TaxonomyShell activePath="/taxonomia/categorias">
        <p>Conteúdo da visão geral</p>
      </TaxonomyShell>,
    );

    const activeLink = screen.getByRole('link', { name: 'Categorias' });
    expect(activeLink).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Visão geral' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(screen.getByText('Conteúdo da visão geral')).toBeInTheDocument();
  });

  it('exposes taxonomy sections as a navigation landmark', () => {
    mockUsePathname.mockReturnValue('/taxonomia/categorias');

    render(
      <TaxonomyShell>
        <p>Conteúdo</p>
      </TaxonomyShell>,
    );

    expect(
      screen.getByRole('navigation', { name: 'Seções da taxonomia' }),
    ).toBeInTheDocument();
  });

  it('has no critical axe violations', async () => {
    mockUsePathname.mockReturnValue('/taxonomia');

    const { container } = render(
      <TaxonomyShell>
        <p>Conteúdo</p>
      </TaxonomyShell>,
    );

    const results = await axe.run(container);
    expect(results.violations.filter((item) => item.impact === 'critical')).toEqual(
      [],
    );
  });
});
