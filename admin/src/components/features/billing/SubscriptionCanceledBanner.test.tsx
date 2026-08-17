/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

import { SubscriptionCanceledBanner } from '~/components/features/billing/SubscriptionCanceledBanner';

describe('SubscriptionCanceledBanner', () => {
  it('shows paid until date and resubscribe CTA', () => {
    render(
      <SubscriptionCanceledBanner
        paidUntil="2026-09-12T00:00:00.000Z"
        subscribeHref="/assinaturas/contratar?establishmentId=est-1"
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/09\/2026/);
    expect(
      screen.getByRole('link', { name: /Assinar novamente/i }),
    ).toHaveAttribute('href', '/assinaturas/contratar?establishmentId=est-1');
  });

  it('shows immediate termination copy when paid until is null', () => {
    render(
      <SubscriptionCanceledBanner
        paidUntil={null}
        subscribeHref="/assinaturas/contratar?establishmentId=est-1"
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/acesso foi encerrado/i);
  });
});
