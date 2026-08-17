/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';

import { AsaasWalletBadge } from '~/components/ui/AsaasWalletBadge';

describe('AsaasWalletBadge', () => {
  it('shows connected wallet status', () => {
    render(
      <AsaasWalletBadge walletId="a1b2c3d4-e5f6-4789-a012-3456789abcde" />,
    );

    expect(
      screen.getByRole('status', { name: /Carteira Asaas conectada/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Conectada/i)).toBeInTheDocument();
  });

  it('shows pending state with link action', async () => {
    const user = userEvent.setup();
    const onLinkWallet = vi.fn(async () => ({ ok: true }));

    render(<AsaasWalletBadge walletId={null} onLinkWallet={onLinkWallet} />);

    expect(
      screen.getByRole('status', { name: /Carteira Asaas pendente/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pendente')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Informar walletId/i }));
    expect(
      screen.getByRole('dialog', { name: /Vincular carteira Asaas/i }),
    ).toBeInTheDocument();
  });

  it('has no critical axe violations in pending state', async () => {
    const { container } = render(<AsaasWalletBadge walletId={null} />);

    const results = await axe.run(container);
    expect(results.violations.filter((item) => item.impact === 'critical')).toEqual([]);
  });
});
