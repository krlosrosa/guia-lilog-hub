'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Button } from '~/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';

type ForceAiRecollectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quotaUsed: number;
  quotaLimit: number;
  onConfirm: () => void;
  pending?: boolean;
};

export function ForceAiRecollectionDialog({
  open,
  onOpenChange,
  quotaUsed,
  quotaLimit,
  onConfirm,
  pending = false,
}: ForceAiRecollectionDialogProps) {
  const quotaRemaining = Math.max(quotaLimit - quotaUsed, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-component="ForceAiRecollectionDialog"
        className="max-w-lg"
        onEscapeKeyDown={() => onOpenChange(false)}
      >
        <DialogHeader>
          <DialogTitle>Recoletar com IA?</DialogTitle>
          <DialogDescription>
            A nova coleta ignora o template determinístico e usa a IA para ler a
            página novamente. Isso consome{' '}
            <strong>1 coleta da sua quota mensal</strong>.
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-[var(--color-warning-foreground)]/30 bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]">
          <AlertTitle>Quota mensal</AlertTitle>
          <AlertDescription>
            Você usou {quotaUsed} de {quotaLimit} coletas neste mês
            {quotaRemaining > 0
              ? ` (${quotaRemaining} restante${quotaRemaining === 1 ? '' : 's'}).`
              : '.'}
          </AlertDescription>
        </Alert>

        <DialogFooter className="gap-3 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-[44px]"
            disabled={pending || quotaRemaining <= 0}
            onClick={onConfirm}
          >
            Recoletar com IA
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
