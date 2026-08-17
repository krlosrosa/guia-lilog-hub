'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { fetchViaCep, type ViaCepResult } from '~/lib/viacep';
import { cn } from '~/lib/utils';

const CEP_DEBOUNCE_MS = 300;
const CEP_ERROR_MESSAGE =
  'CEP não encontrado — preencha o endereço manualmente';

function normalizeCepDigits(cep: string): string {
  return cep.replace(/\D/g, '').slice(0, 8);
}

function formatCepMask(digits: string): string {
  const normalized = normalizeCepDigits(digits);
  if (normalized.length <= 5) {
    return normalized;
  }

  return `${normalized.slice(0, 5)}-${normalized.slice(5)}`;
}

export type CepInputProps = {
  value: string;
  onChange: (value: string) => void;
  onViaCepResolved: (result: ViaCepResult) => void;
  disabled?: boolean;
  name?: string;
  id?: string;
  required?: boolean;
};

export function CepInput({
  value,
  onChange,
  onViaCepResolved,
  disabled = false,
  name,
  id,
  required = false,
}: CepInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const digits = normalizeCepDigits(value);
  const isComplete = digits.length === 8;

  type FetchStatus = 'idle' | 'loading' | 'error';

  const [fetchState, setFetchState] = useState<{
    cep: string;
    status: FetchStatus;
  }>({ cep: '', status: 'idle' });

  const loading =
    isComplete && fetchState.cep === digits && fetchState.status === 'loading';
  const error =
    isComplete && fetchState.cep === digits && fetchState.status === 'error'
      ? CEP_ERROR_MESSAGE
      : null;

  useEffect(() => {
    if (!isComplete) {
      return;
    }

    let cancelled = false;
    const timeoutId = setTimeout(() => {
      setFetchState({ cep: digits, status: 'loading' });

      void fetchViaCep(digits).then((result) => {
        if (cancelled) {
          return;
        }

        if (result === null) {
          setFetchState({ cep: digits, status: 'error' });
          return;
        }

        setFetchState({ cep: digits, status: 'idle' });
        onViaCepResolved(result);
      });
    }, CEP_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [digits, isComplete, onViaCepResolved]);

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>
        CEP{' '}
        {required ? (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        ) : null}
      </Label>
      <div className="relative">
        <Input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          disabled={disabled}
          required={required}
          value={formatCepMask(value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn('min-h-[44px] pr-10', error && 'border-destructive')}
          onChange={(event) => {
            onChange(normalizeCepDigits(event.target.value));
          }}
          onBlur={(event) => {
            onChange(normalizeCepDigits(event.target.value));
          }}
        />
        {loading ? (
          <Loader2
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ) : null}
        {name ? <input type="hidden" name={name} value={value} readOnly /> : null}
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
