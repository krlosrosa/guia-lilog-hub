/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CompletionStatusBadge } from '~/features/establishment-owner/completion-status-badge';

describe('CompletionStatusBadge', () => {
  it('renders Completo when establishment is complete', () => {
    render(<CompletionStatusBadge isComplete />);

    expect(screen.getByText('Completo')).toBeInTheDocument();
  });

  it('renders Incompleto when establishment is incomplete', () => {
    render(<CompletionStatusBadge isComplete={false} />);

    expect(screen.getByText('Incompleto')).toBeInTheDocument();
  });
});
