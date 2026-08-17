/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';

import { LoginErrorAlert } from '~/features/establishment-owner/login-error-alert';

describe('LoginErrorAlert', () => {
  it('explains a failed Google sign-in for the oauth code', () => {
    render(<LoginErrorAlert error="oauth" />);

    expect(
      screen.getByText(/Falha ao concluir o login com o Google/i),
    ).toBeInTheDocument();
  });

  it('explains a temporary failure for the login code', () => {
    render(<LoginErrorAlert error="login" />);

    expect(
      screen.getByText(/Não foi possível entrar no momento/i),
    ).toBeInTheDocument();
  });

  it('points to support for the config code', () => {
    render(<LoginErrorAlert error="config" />);

    expect(
      screen.getByText(/indisponível nesta cidade/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/suporte/i)).toBeInTheDocument();
  });

  it('falls back to a generic message for an unknown code', () => {
    render(<LoginErrorAlert error="qualquer-coisa" />);

    expect(
      screen.getByText(/Não foi possível concluir o login/i),
    ).toBeInTheDocument();
  });

  it('falls back to a generic message for an inherited object key', () => {
    render(<LoginErrorAlert error="toString" />);

    expect(
      screen.getByText(/Não foi possível concluir o login/i),
    ).toBeInTheDocument();
  });

  it('renders nothing without an error code', () => {
    const { container } = render(<LoginErrorAlert />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders nothing for an empty error code', () => {
    const { container } = render(<LoginErrorAlert error="" />);

    expect(container).toBeEmptyDOMElement();
  });

  it('exposes the message through the alert role', () => {
    render(<LoginErrorAlert error="oauth" />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível entrar');
    expect(alert).toHaveTextContent(/Google/);
  });

  it('has no critical axe violations', async () => {
    const { container } = render(<LoginErrorAlert error="oauth" />);

    const results = await axe.run(container);
    expect(
      results.violations.filter((item) => item.impact === 'critical'),
    ).toEqual([]);
  });
});
