'use client';

import { useActionState } from 'react';

import { changePasswordAction } from '~/actions/auth.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(
    changePasswordAction,
    null,
  );

  return (
    <Card className="card-elevated w-full max-w-md border-border/80 shadow-sm">
      <CardHeader className="sr-only">
        <CardTitle className="text-2xl tracking-tight">Alterar senha</CardTitle>
        <CardDescription>
          Por segurança, defina uma nova senha antes de continuar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4" noValidate>
          {state && !state.ok ? (
            <Alert variant="destructive" id="change-password-error">
              <AlertDescription>{state.error.message}</AlertDescription>
            </Alert>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="currentPassword">Senha atual</Label>
            <Input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              className="min-h-[44px]"
              aria-invalid={state && !state.ok ? true : undefined}
              aria-describedby={
                state && !state.ok ? 'change-password-error' : undefined
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword">Nova senha</Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              className="min-h-[44px]"
              aria-invalid={state && !state.ok ? true : undefined}
              aria-describedby={
                state && !state.ok ? 'change-password-error' : undefined
              }
            />
          </div>
          <Button
            type="submit"
            className="min-h-[44px] w-full"
            disabled={pending}
          >
            {pending ? 'Salvando…' : 'Salvar nova senha'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
