'use client';

import { PencilLine, Wallet } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { formatWalletIdPreview } from '~/features/franchise-billing/franchisee-billing.helpers';
import { cn } from '~/lib/utils';

type AsaasWalletBadgeProps = {
  walletId: string | null;
  onLinkWallet?: (walletId: string) => Promise<{ ok: boolean; error?: string }>;
  className?: string;
};

export function AsaasWalletBadge({
  walletId,
  onLinkWallet,
  className,
}: AsaasWalletBadgeProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draftWalletId, setDraftWalletId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isConnected = Boolean(walletId);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!onLinkWallet) {
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    const result = await onLinkWallet(draftWalletId.trim());
    setSubmitting(false);

    if (result.ok) {
      setDialogOpen(false);
      setDraftWalletId('');
      return;
    }

    setErrorMessage(result.error ?? 'Não foi possível vincular a carteira.');
  }

  return (
    <>
      <div
        role="status"
        aria-label={
          isConnected
            ? `Carteira Asaas conectada: ${walletId}`
            : 'Carteira Asaas pendente de vínculo'
        }
        className={cn(
          'flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium',
          isConnected
            ? 'border-[var(--color-success-default)]/30 bg-[color-mix(in_srgb,var(--color-success-surface)_40%,transparent)] text-[var(--color-success-foreground)]'
            : 'border-[var(--color-warning-default)]/30 bg-[color-mix(in_srgb,var(--color-warning-surface)_40%,transparent)] text-[var(--color-warning-foreground)]',
          className,
        )}
      >
        <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {isConnected ? (
          <>
            <span
              className="h-2 w-2 rounded-full bg-[var(--color-success-default)] motion-safe:animate-pulse"
              aria-hidden="true"
            />
            <span>
              Carteira Asaas:{' '}
              <strong>{formatWalletIdPreview(walletId ?? '')}</strong> (Conectada)
            </span>
            {onLinkWallet ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-[44px] gap-1 px-2 text-xs"
                onClick={() => {
                  setDraftWalletId(walletId ?? '');
                  setErrorMessage(null);
                  setDialogOpen(true);
                }}
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                Editar
              </Button>
            ) : null}
          </>
        ) : (
          <>
            <Badge
              variant="secondary"
              className="border-transparent bg-[var(--color-warning-surface)] text-[10px] font-bold text-[var(--color-warning-foreground)]"
            >
              Pendente
            </Badge>
            <span>
              Sem carteira vinculada — repasses de split não serão creditados.
            </span>
            {onLinkWallet ? (
              <Button
                type="button"
                size="sm"
                className="min-h-[44px] text-xs font-bold"
                onClick={() => {
                  setDraftWalletId('');
                  setErrorMessage(null);
                  setDialogOpen(true);
                }}
              >
                Informar walletId
              </Button>
            ) : null}
          </>
        )}
      </div>

      {onLinkWallet ? (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Vincular carteira Asaas</DialogTitle>
              <DialogDescription>
                Informe o identificador UUID da sua subconta Asaas para receber
                repasses automáticos de comissão via split. Sem carteira vinculada,
                os pagamentos das suas cidades não geram repasse para você.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="asaas-wallet-id">Wallet ID (UUID Asaas)</Label>
                <Input
                  id="asaas-wallet-id"
                  name="walletId"
                  value={draftWalletId}
                  onChange={(event) => setDraftWalletId(event.target.value)}
                  placeholder="a1b2c3d4-e5f6-4789-a012-3456789abcde"
                  autoComplete="off"
                  required
                  className="min-h-[44px] font-mono text-xs"
                />
              </div>

              {errorMessage ? (
                <p
                  role="alert"
                  className="rounded-xl border border-[var(--color-error-default)]/30 bg-[var(--color-error-surface)] px-4 py-3 text-sm text-[var(--color-error-foreground)]"
                >
                  {errorMessage}
                </p>
              ) : null}

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-[44px]"
                  onClick={() => setDialogOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="min-h-[44px]"
                  disabled={submitting || draftWalletId.trim().length === 0}
                >
                  {submitting ? 'Salvando…' : 'Salvar carteira'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
