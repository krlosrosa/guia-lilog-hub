/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

import { OnboardingProgressBar } from '~/components/features/marketing-campaigns/onboarding-progress-bar';

describe('OnboardingProgressBar', () => {
  it('exposes progressbar semantics', () => {
    render(<OnboardingProgressBar current={2} total={4} slotLabel="objetivo" />);

    const bar = screen.getByRole('progressbar', {
      name: 'Progresso do onboarding: pergunta 2 de 4',
    });

    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '4');
    expect(screen.getByText('Slot: objetivo')).toBeInTheDocument();
  });
});
