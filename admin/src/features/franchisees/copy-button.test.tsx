/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CopyButton } from '~/features/franchisees/copy-button';

describe('CopyButton', () => {
  it('copies value to clipboard and shows feedback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    render(<CopyButton value="Kx9#mP2vLq8nRw" />);

    const button = screen.getByRole('button', {
      name: 'Copiar senha temporária',
    });
    await userEvent.click(button);

    expect(writeText).toHaveBeenCalledWith('Kx9#mP2vLq8nRw');
    expect(screen.getByText('Copiado!')).toBeInTheDocument();
  });
});
