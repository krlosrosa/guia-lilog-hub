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

type RecollectionConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  humanEditCount: number;
  sessionsCount: number;
  onConfirm: () => void;
  pending?: boolean;
};

export function RecollectionConfirmDialog({
  open,
  onOpenChange,
  humanEditCount,
  sessionsCount,
  onConfirm,
  pending = false,
}: RecollectionConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-component="RecollectionConfirmDialog"
        className="max-w-lg"
        onEscapeKeyDown={() => onOpenChange(false)}
      >
        <DialogHeader>
          <DialogTitle>Substituir agenda revisada?</DialogTitle>
          <DialogDescription>
            Esta semana já tem conteúdo que você corrigiu manualmente. A nova
            coleta vai substituir{' '}
            <strong>
              {humanEditCount} correção{humanEditCount === 1 ? '' : 'ões'} sua
              {humanEditCount === 1 ? '' : 's'}
            </strong>{' '}
            e{' '}
            <strong>
              {sessionsCount} sessão{sessionsCount === 1 ? '' : 'ões'}
            </strong>{' '}
            atuais.
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-[var(--color-warning-foreground)]/30 bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]">
          <AlertTitle>O que será substituído</AlertTitle>
          <AlertDescription>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
              <li>Sessões e metadados coletados pela IA</li>
              <li>Campos que você corrigiu manualmente</li>
            </ul>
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
            variant="destructive"
            className="min-h-[44px]"
            disabled={pending}
            onClick={onConfirm}
          >
            Substituir agenda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
