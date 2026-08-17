/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CancelSubscriptionDialog } from '~/components/features/billing/CancelSubscriptionDialog';

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  establishmentName: 'Barbearia Estilo Bauru',
  paidUntil: '2026-09-12T00:00:00.000Z',
  activeModules: [
    {
      subscriptionId: 'mod-1',
      catalogItemId: 'cat-1',
      name: 'Campanhas de Marketing',
      contractedPrice: 29.9,
      nextDueDate: '2026-09-12T00:00:00.000Z',
      billingType: 'CREDIT_CARD' as const,
    },
  ],
  isPending: false,
  errorMessage: null,
  onConfirm: vi.fn(),
};

describe('CancelSubscriptionDialog', () => {
  beforeEach(() => {
    defaultProps.onOpenChange.mockReset();
    defaultProps.onConfirm.mockReset();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('shows consequences with paid until date and cascade modules', () => {
    render(<CancelSubscriptionDialog {...defaultProps} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/válida até/i);
    expect(dialog).toHaveTextContent(/09\/2026/);
    expect(dialog).toHaveTextContent(/Campanhas de Marketing/i);
  });

  it('shows immediate termination copy when paid until is missing', () => {
    render(
      <CancelSubscriptionDialog {...defaultProps} paidUntil={null} activeModules={[]} />,
    );

    expect(screen.getByRole('dialog')).toHaveTextContent(/encerrado imediatamente/i);
  });

  it('confirms without reason when fields are empty', async () => {
    const user = userEvent.setup();
    render(<CancelSubscriptionDialog {...defaultProps} />);

    await user.click(
      screen.getByRole('button', { name: /Confirmar cancelamento/i }),
    );

    expect(defaultProps.onConfirm).toHaveBeenCalledWith({});
  });

  it('passes optional notes on confirm', async () => {
    const user = userEvent.setup();
    render(<CancelSubscriptionDialog {...defaultProps} />);

    await user.type(
      screen.getByLabelText(/Complemento/i),
      'Valor alto para o retorno.',
    );
    await user.click(
      screen.getByRole('button', { name: /Confirmar cancelamento/i }),
    );

    expect(defaultProps.onConfirm).toHaveBeenCalledWith({
      notes: 'Valor alto para o retorno.',
    });
  });

  it('closes without confirming when Voltar is clicked', async () => {
    const user = userEvent.setup();
    render(<CancelSubscriptionDialog {...defaultProps} />);

    await user.click(screen.getByRole('button', { name: /Voltar/i }));

    expect(defaultProps.onOpenChange).toHaveBeenCalledWith(false);
    expect(defaultProps.onConfirm).not.toHaveBeenCalled();
  });

  it('announces provider errors inside the dialog', () => {
    render(
      <CancelSubscriptionDialog
        {...defaultProps}
        errorMessage="O gateway de pagamento está indisponível."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /gateway de pagamento está indisponível/i,
    );
  });
});
