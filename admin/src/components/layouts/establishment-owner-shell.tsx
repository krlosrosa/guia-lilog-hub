import type { ReactNode } from 'react';

import { OwnerShellLayout } from '~/components/layouts/owner-shell-layout';

type EstablishmentOwnerShellProps = {
  children: ReactNode;
  userName: string;
  userEmail: string;
};

export function EstablishmentOwnerShell({
  children,
  userName,
  userEmail,
}: EstablishmentOwnerShellProps) {
  return (
    <OwnerShellLayout userName={userName} userEmail={userEmail}>
      {children}
    </OwnerShellLayout>
  );
}
