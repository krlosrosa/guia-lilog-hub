'use client';

import { Loader2, Lock, Mail } from 'lucide-react';
import { useActionState } from 'react';

import { loginAction } from '~/actions/auth.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, null);

  return (
    <Card className="card-elevated rounded-2xl border-border p-6 sm:p-8">
      <form action={formAction} className="space-y-5" noValidate>
        {state && !state.ok ? (
          <Alert variant="destructive" id="login-error">
            <AlertDescription>{state.error.message}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="seu@email.com"
              required
              aria-invalid={state && !state.ok ? true : undefined}
              aria-describedby={state && !state.ok ? 'login-error' : undefined}
              className="input-refined min-h-[44px] pl-10"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              required
              aria-invalid={state && !state.ok ? true : undefined}
              aria-describedby={state && !state.ok ? 'login-error' : undefined}
              className="input-refined min-h-[44px] pl-10"
            />
          </div>
        </div>

        <Button
          type="submit"
          className="min-h-[44px] w-full text-base font-semibold"
          disabled={pending}
        >
          {pending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Entrando…
            </>
          ) : (
            'Entrar'
          )}
        </Button>
      </form>
    </Card>
  );
}
