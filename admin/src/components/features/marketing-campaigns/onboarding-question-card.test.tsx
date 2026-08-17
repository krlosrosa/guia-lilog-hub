/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { OnboardingQuestionCard } from '~/components/features/marketing-campaigns/onboarding-question-card';

describe('OnboardingQuestionCard', () => {
  it('renders radio option and handles selection', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <OnboardingQuestionCard label="Promoção" selected={false} onSelect={onSelect} />,
    );

    const option = screen.getByRole('radio', { name: 'Promoção' });
    expect(option).toHaveAttribute('aria-checked', 'false');

    await user.click(option);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
