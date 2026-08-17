/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EstablishmentTaxonomySelection } from './establishment-taxonomy-selection';

const options = {
  categories: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Alimentação',
      slug: 'alimentacao',
      parentId: null,
      scope: 'GLOBAL' as const,
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Padaria',
      slug: 'padaria',
      parentId: '11111111-1111-4111-8111-111111111111',
      scope: 'LOCAL' as const,
    },
    {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Serviços',
      slug: 'servicos',
      parentId: null,
      scope: 'GLOBAL' as const,
    },
  ],
  attributes: [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      name: 'Delivery',
      slug: 'delivery',
      scope: 'GLOBAL' as const,
      categoryIds: ['22222222-2222-4222-8222-222222222222'],
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      name: 'Estacionamento',
      slug: 'estacionamento',
      scope: 'GLOBAL' as const,
      categoryIds: ['33333333-3333-4333-8333-333333333333'],
    },
  ],
};

describe('EstablishmentTaxonomySelection', () => {
  it('renders empty state when city has no categories', () => {
    render(
      <EstablishmentTaxonomySelection
        options={{ categories: [], attributes: [] }}
        categoryId=""
        subcategoryId={null}
        attributeIds={[]}
        onCategoryChange={vi.fn()}
        onSubcategoryChange={vi.fn()}
        onAttributeIdsChange={vi.fn()}
      />,
    );

    expect(screen.getByTestId('establishment-taxonomy-empty')).toBeInTheDocument();
  });

  it('shows subcategory select after choosing a root with children', () => {
    render(
      <EstablishmentTaxonomySelection
        options={options}
        categoryId="11111111-1111-4111-8111-111111111111"
        subcategoryId={null}
        attributeIds={[]}
        onCategoryChange={vi.fn()}
        onSubcategoryChange={vi.fn()}
        onAttributeIdsChange={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/Subcategoria/i)).toBeInTheDocument();
  });

  it('clears incompatible attributes when root changes', () => {
    const onCategoryChange = vi.fn();
    const onSubcategoryChange = vi.fn();
    const onAttributeIdsChange = vi.fn();

    render(
      <EstablishmentTaxonomySelection
        options={options}
        categoryId="33333333-3333-4333-8333-333333333333"
        subcategoryId={null}
        attributeIds={['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']}
        onCategoryChange={onCategoryChange}
        onSubcategoryChange={onSubcategoryChange}
        onAttributeIdsChange={onAttributeIdsChange}
      />,
    );

    fireEvent.click(screen.getByLabelText(/^Categoria/i));
    fireEvent.click(screen.getByRole('option', { name: 'Alimentação' }));

    expect(onCategoryChange).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
    );
    expect(onSubcategoryChange).toHaveBeenCalledWith(null);
    expect(onAttributeIdsChange).toHaveBeenCalledWith([]);
  });
});
