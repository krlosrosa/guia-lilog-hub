/**
 * @vitest-environment jsdom
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CepInput } from '~/features/establishment-owner/cep-input';
import { fetchViaCep, type ViaCepResult } from '~/lib/viacep';

vi.mock('~/lib/viacep', () => ({
  fetchViaCep: vi.fn(),
}));

type TestCepInputProps = {
  initialValue?: string;
  onViaCepResolved?: (result: ViaCepResult) => void;
};

function TestCepInput({
  initialValue = '',
  onViaCepResolved = vi.fn(),
}: TestCepInputProps) {
  const [value, setValue] = useState(initialValue);

  return (
    <CepInput
      value={value}
      onChange={setValue}
      onViaCepResolved={onViaCepResolved}
      id="cep"
      name="cep"
      required
    />
  );
}

function flushPromises() {
  return Promise.resolve();
}

describe('CepInput', () => {
  beforeEach(() => {
    vi.mocked(fetchViaCep).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders labeled CEP input', () => {
    render(<TestCepInput />);

    expect(screen.getByLabelText(/CEP/)).toBeInTheDocument();
  });

  it('formats value with CEP mask and emits normalized digits', async () => {
    const user = userEvent.setup();
    render(<TestCepInput />);

    const input = screen.getByLabelText(/CEP/);
    await user.type(input, '17010000');

    expect(input).toHaveValue('17010-000');
    expect(screen.getByDisplayValue('17010-000')).toBe(input);
  });

  it('calls onViaCepResolved after 8 digits and debounce', async () => {
    vi.useFakeTimers();

    const onViaCepResolved = vi.fn();
    const viaCepResult: ViaCepResult = {
      logradouro: 'Rua Exemplo',
      bairro: 'Centro',
      localidade: 'Bauru',
      uf: 'SP',
    };

    vi.mocked(fetchViaCep).mockResolvedValue(viaCepResult);

    render(<TestCepInput onViaCepResolved={onViaCepResolved} />);

    fireEvent.change(screen.getByLabelText(/CEP/), {
      target: { value: '17010-000' },
    });

    expect(fetchViaCep).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
      await flushPromises();
    });

    expect(fetchViaCep).toHaveBeenCalledWith('17010000');
    expect(onViaCepResolved).toHaveBeenCalledWith(viaCepResult);
  });

  it('shows spinner while ViaCEP request is in progress', async () => {
    vi.useFakeTimers();

    let resolveFetch: (value: ViaCepResult | null) => void = () => undefined;
    vi.mocked(fetchViaCep).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<TestCepInput />);

    fireEvent.change(screen.getByLabelText(/CEP/), {
      target: { value: '17010-000' },
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
      await flushPromises();
    });

    expect(screen.getByLabelText(/CEP/).parentElement).toContainElement(
      document.querySelector('.animate-spin') as Element,
    );

    await act(async () => {
      resolveFetch({
        logradouro: 'Rua Exemplo',
        bairro: 'Centro',
        localidade: 'Bauru',
        uf: 'SP',
      });
      await flushPromises();
    });

    expect(
      screen.getByLabelText(/CEP/).parentElement?.querySelector('.animate-spin'),
    ).toBeNull();
  });

  it('shows error message when ViaCEP returns null', async () => {
    vi.useFakeTimers();

    vi.mocked(fetchViaCep).mockResolvedValue(null);

    render(<TestCepInput />);

    fireEvent.change(screen.getByLabelText(/CEP/), {
      target: { value: '00000-000' },
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
      await flushPromises();
    });

    expect(
      screen.getByText(
        'CEP não encontrado — preencha o endereço manualmente',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/CEP/)).toHaveAttribute('aria-invalid', 'true');
  });
});
