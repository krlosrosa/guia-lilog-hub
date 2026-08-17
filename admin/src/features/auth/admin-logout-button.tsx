'use client';

import type { ReactNode } from 'react';

import { logoutAction } from '~/actions/auth.actions';
import { Button } from '~/components/ui/button';

type AdminLogoutButtonProps = {
  className?: string;
  label?: ReactNode;
};

export function AdminLogoutButton({
  className,
  label = 'Sair',
}: AdminLogoutButtonProps) {
  return (
    <form action={logoutAction}>
      <Button
        type="submit"
        variant="outline"
        className={className ?? 'min-h-[44px]'}
      >
        {label}
      </Button>
    </form>
  );
}
