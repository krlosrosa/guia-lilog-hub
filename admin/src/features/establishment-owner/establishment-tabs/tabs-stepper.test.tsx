/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';

import { EstablishmentTabsStepper } from './tabs-stepper';

const establishment: EstablishmentDetailDto = {
  id: 'est-1',
  name: 'Padaria Nova',
  slug: 'padaria-nova',
  description: null,
  category: null,
  categoryId: null,
  subcategoryId: null,
  categoryName: null,
  subcategoryName: null,
  categorySource: null,
  cep: null,
  street: null,
  number: null,
  complement: null,
  neighborhood: null,
  lat: null,
  lng: null,
  addressCity: null,
  addressState: null,
  phone: null,
  isComplete: false,
  isActive: true,
};

describe('EstablishmentTabsStepper', () => {
  it('renders five clickable step tabs', () => {
    render(
      <EstablishmentTabsStepper
        activeTabId="identity"
        establishment={establishment}
        onTabChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('tablist', {
        name: 'Etapas do cadastro',
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(
      screen.getByRole('tab', { name: 'Ir para Identidade' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Etapa 1 de 5')).toBeInTheDocument();
    expect(
      screen.getByText('Clique na etapa que deseja editar'),
    ).toBeInTheDocument();
  });

  it('calls onTabChange when a tab is clicked', () => {
    const onTabChange = vi.fn();

    render(
      <EstablishmentTabsStepper
        activeTabId="identity"
        establishment={establishment}
        onTabChange={onTabChange}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Ir para Perfil do Negócio' }));
    expect(onTabChange).toHaveBeenCalledWith('profile');
  });
});
