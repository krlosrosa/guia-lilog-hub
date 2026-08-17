import type { ReactNode } from 'react';

import { getEstablishmentOwnerMe } from '~/actions/establishment-owner.actions';
import { EstablishmentOwnerShell } from '~/components/layouts/establishment-owner-shell';
import { assertAuthenticated, assertEstablishmentOwner } from '~/lib/assert-role';

export default async function EstablishmentOwnerProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await assertAuthenticated();
  await assertEstablishmentOwner();

  const profile = await getEstablishmentOwnerMe();

  return (
    <EstablishmentOwnerShell
      userName={profile.name}
      userEmail={profile.email}
    >
      {children}
    </EstablishmentOwnerShell>
  );
}
