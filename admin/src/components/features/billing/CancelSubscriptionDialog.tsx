'use client';

import { Loader2 } from 'lucide-react';
import { useId, useState } from 'react';

import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Textarea } from '~/components/ui/textarea';
import {
  CANCELLATION_REASON_OPTIONS,
  type CancellationReasonOption,
} from '~/features/owner-billing/cancel-subscription.types';
import { formatBillingDate } from '~/features/owner-billing/owner-billing.helpers';
import type { EstablishmentModuleSubscriptionDto } from '~/features/owner-billing/owner-billing.types';
import { formatMonthlyPrice } from '~/features/admin-billing/billing-formatters';

type CancelSubscriptionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  establishmentName: string;
  paidUntil: string | null;
  activeModules: EstablishmentModuleSubscriptionDto[];
  isPending: boolean;
  errorMessage: string | null;
  onConfirm: (input: { reason?: string; notes?: string }) => void;
};

export function CancelSubscriptionDialog({
  open,
  onOpenChange,
  establishmentName,
  paidUntil,
  activeModules,
  isPending,
  errorMessage,
  onConfirm,
}: CancelSubscriptionDialogProps) {
  const reasonId = useId();
  const notesId = useId();
  const [reason, setReason] = useState<CancellationReasonOption | ''>('');
  const [notes, setNotes] = useState('');

  const formattedPaidUntil = formatBillingDate(paidUntil);
  const hasPaidUntil = Boolean(formattedPaidUntil);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && !isPending) {
      setReason('');
      setNotes('');
    }

    onOpenChange(nextOpen);
  }

  function handleConfirm() {
    onConfirm({
      reason: reason || undefined,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-lg"
        data-testid="cancel-subscription-dialog"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Cancelar assinatura</DialogTitle>
          <DialogDescription>
            {establishmentName} · mensalidade base
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div
            className="rounded-lg border border-[var(--color-warning-default)]/30 bg-[var(--color-warning-surface)] p-4 text-sm text-[var(--color-warning-foreground)]"
            role="note"
          >
            <p className="font-medium">O que acontece ao confirmar</p>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              {hasPaidUntil ? (
                <li>
                  Sua assinatura permanece <strong>válida até {formattedPaidUntil}</strong>{' '}
                  — você continua com acesso ao que já pagou.
                </li>
              ) : (
                <li>
                  Seu acesso será encerrado <strong>imediatamente</strong> após a
                  confirmação.
                </li>
              )}
              <li>
                <strong>Nenhuma cobrança nova</strong> será gerada após a confirmação.
              </li>
              {activeModules.length > 0 ? (
                <li>
                  Estes módulos também serão cancelados:
                  <ul className="mt-1 list-disc pl-5">
                    {activeModules.map((module) => (
                      <li key={module.subscriptionId}>
                        {module.name} ({formatMonthlyPrice(module.contractedPrice)}/mês)
                      </li>
                    ))}
                  </ul>
                </li>
              ) : null}
            </ul>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-foreground">
              Por que você está cancelando?{' '}
              <span className="font-normal text-muted-foreground">(opcional)</span>
            </legend>
            <div>
              <label htmlFor={reasonId} className="sr-only">
                Motivo do cancelamento
              </label>
              <Select
                value={reason}
                onValueChange={(value) =>
                  setReason(value as CancellationReasonOption | '')
                }
                disabled={isPending}
              >
                <SelectTrigger
                  id={reasonId}
                  className="min-h-[44px] w-full"
                  aria-label="Motivo do cancelamento"
                >
                  <SelectValue placeholder="Selecione um motivo (opcional)" />
                </SelectTrigger>
                <SelectContent>
                  {CANCELLATION_REASON_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label
                htmlFor={notesId}
                className="mb-1 block text-xs text-muted-foreground"
              >
                Complemento (opcional, até 500 caracteres)
              </label>
              <Textarea
                id={notesId}
                rows={3}
                maxLength={500}
                placeholder="Conte um pouco mais, se quiser…"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={isPending}
              />
            </div>
          </fieldset>

          {errorMessage ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <DialogFooter className="flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            disabled={isPending}
            onClick={() => handleOpenChange(false)}
          >
            Voltar
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="min-h-[44px]"
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Cancelando…
              </>
            ) : (
              'Confirmar cancelamento'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
