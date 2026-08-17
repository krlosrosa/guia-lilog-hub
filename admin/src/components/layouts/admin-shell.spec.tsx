import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('~/actions/auth.actions', () => ({
  logoutAction: vi.fn(),
}));

import { AdminShell } from './admin-shell';

describe('AdminShell', () => {
  it('renders header and content slot', () => {
    const markup = renderToStaticMarkup(
      <AdminShell userEmail="admin@example.com">
        <p>Conteúdo interno</p>
      </AdminShell>,
    );

    expect(markup).toContain('Guia Comercial');
    expect(markup).toContain('href="/franqueados"');
    expect(markup).toContain('Franqueados');
    expect(markup).toContain('href="/precificacao-catalogo"');
    expect(markup).toContain('Preços &amp; Catálogo');
    expect(markup).toContain('href="/taxonomia"');
    expect(markup).toContain('Taxonomia');
    expect(markup).toContain('Conteúdo interno');
    expect(markup).toContain('data-slot="admin-shell-header"');
    expect(markup).toContain('data-slot="admin-shell-content"');
  });
});
