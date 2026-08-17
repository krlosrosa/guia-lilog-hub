'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { toggleEstablishmentStatus } from '~/actions/establishments.actions';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { cn } from '~/lib/utils';

type EstablishmentDeactivateButtonProps = {
  establishmentId: string;
  establishmentName: string;
  className?: string;
  variant?: 'icon' | 'text';
  onDeactivated?: () => void;
};

export function EstablishmentDeactivateButton({
  establishmentId,
  establishmentName,
  className,
  variant = 'icon',
  onDeactivated,
}: EstablishmentDeactivateButtonProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDeactivate = async () => {
    setPending(true);
    setErrorMessage(null);

    const result = await toggleEstablishmentStatus({
      establishmentId,
      isActive: false,
    });

    setPending(false);

    if (!result.ok) {
      setErrorMessage(result.error.message);
      return;
    }

    setDialogOpen(false);
    onDeactivated?.();
    router.refresh();
  };

  return (
    <>
      {variant === 'icon' ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(
            'h-10 w-10 shrink-0 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10',
            className,
          )}
          aria-label={`Desativar ${establishmentName}`}
          onClick={() => setDialogOpen(true)}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            'h-8 px-2 text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive',
            className,
          )}
          onClick={() => setDialogOpen(true)}
        >
          Desativar
        </Button>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent aria-describedby="deactivate-establishment-description">
          <DialogHeader>
            <DialogTitle>Desativar estabelecimento?</DialogTitle>
            <DialogDescription id="deactivate-establishment-description">
              {establishmentName} deixará de aparecer como ativo na listagem.
              Você poderá cadastrar outro negócio normalmente.
            </DialogDescription>
          </DialogHeader>

          {errorMessage ? (
            <p className="text-sm text-destructive" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => {
                void handleDeactivate();
              }}
            >
              {pending ? 'Desativando…' : 'Confirmar desativação'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
