/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

import { PostTextVariationCards } from '~/components/features/marketing-campaigns/post-text-variation-cards';

describe('PostTextVariationCards', () => {
  it('renders variations with copy action', () => {
    render(
      <PostTextVariationCards
        variations={[
          {
            caption: 'Legenda de teste',
            hashtags: ['#guia'],
            cta: 'Confira',
          },
        ]}
        postTypeLabel="Feed"
      />,
    );

    expect(screen.getByText('Legenda de teste')).toBeInTheDocument();
    expect(screen.getByText('#guia')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar variação 1' })).toBeInTheDocument();
  });
});
