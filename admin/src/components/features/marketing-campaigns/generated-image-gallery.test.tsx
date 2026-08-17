/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';

import { GeneratedImageGallery } from '~/components/features/marketing-campaigns/generated-image-gallery';

vi.mock('~/actions/marketing-campaigns.actions', () => ({
  getPostImageGenerationStatus: vi.fn(),
}));

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe('GeneratedImageGallery', () => {
  it('shows loading placeholders while pending', () => {
    renderWithQuery(
      <GeneratedImageGallery
        postId="post-1"
        initialStatus="PENDING"
        initialImages={[]}
      />,
    );

    expect(screen.getByTestId('generated-image-gallery-loading')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Gerando imagem')).toHaveLength(2);
  });

  it('shows error state when generation failed', () => {
    renderWithQuery(
      <GeneratedImageGallery
        postId="post-1"
        initialStatus="FAILED"
        initialImages={[]}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByTestId('post-ai-error-state')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tentar gerar imagens novamente' }),
    ).toBeInTheDocument();
  });
});
