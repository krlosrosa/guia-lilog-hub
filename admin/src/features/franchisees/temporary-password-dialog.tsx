'use client';

import { CheckCircle2 } from 'lucide-react';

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
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { CopyButton } from '~/features/franchisees/copy-button';

export type TemporaryPasswordDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  franchiseeName: string;
  cityLabel: string;
  email: string;
  temporaryPassword: string;
  onGoToList: () => void;
};

export function TemporaryPasswordDialog({
  open,
  onOpenChange,
  franchiseeName,
  cityLabel,
  email,
  temporaryPassword,
  onGoToList,
}: TemporaryPasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="card-elevated max-w-md rounded-2xl border-border/80 sm:max-w-md"
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <DialogHeader className="space-y-0 text-left">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-success-surface)] text-[var(--color-success-default)]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <DialogTitle>Franqueado cadastrado</DialogTitle>
              <DialogDescription>
                {franchiseeName} foi vinculado a {cityLabel}. Repasse a senha
                abaixo ao franqueado — ela{' '}
                <strong className="text-foreground">não será exibida novamente</strong>
                .
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              E-mail de login
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">{email}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="temporary-password">Senha temporária</Label>
            <div className="flex gap-2">
              <Input
                id="temporary-password"
                readOnly
                aria-readonly="true"
                value={temporaryPassword}
                className="min-h-[44px] flex-1 font-mono text-sm"
              />
              <CopyButton value={temporaryPassword} />
            </div>
          </div>
        </div>

        <Alert
          role="status"
          className="border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-900"
        >
          <AlertDescription>
            O franqueado precisará trocar esta senha no primeiro acesso em{' '}
            <code className="rounded bg-amber-100/80 px-1 text-xs">/login</code>
            .
          </AlertDescription>
        </Alert>

        <DialogFooter className="flex-col-reverse gap-3 sm:flex-row sm:justify-stretch">
          <Button
            type="button"
            className="min-h-[44px] sm:flex-1"
            onClick={onGoToList}
          >
            Ir para listagem
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
