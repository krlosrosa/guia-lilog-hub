/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';

import { CompletionProgressBar } from './completion-progress-bar';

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

describe('CompletionProgressBar', () => {
  it('renders mandatory progress summary and progressbar', () => {
    render(<CompletionProgressBar establishment={establishment} />);

    expect(
      screen.getByText('1 de 4 informações obrigatórias preenchidas'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Categoria, Endereço, Contato faltando'),
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
  });
});
