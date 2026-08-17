'use client';

import { Check, Copy } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

type TextCopyButtonProps = {
  value: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  className?: string;
};

export function TextCopyButton({
  value,
  label = 'Copiar',
  copiedLabel = 'Copiado!',
  ariaLabel = 'Copiar texto',
  className,
}: TextCopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearResetTimer, [clearResetTimer]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearResetTimer();
      resetTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className={cn('min-h-[44px] shrink-0', className)}
      onClick={() => void handleCopy()}
      aria-label={ariaLabel}
    >
      {copied ? (
        <>
          <Check aria-hidden="true" />
          {copiedLabel}
        </>
      ) : (
        <>
          <Copy aria-hidden="true" />
          {label}
        </>
      )}
    </Button>
  );
}
