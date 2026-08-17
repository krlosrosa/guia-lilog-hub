import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { getFranchiseeMe } from '~/actions/franchisees.actions';
import { FranchiseeShell } from '~/components/layouts/franchisee-shell';
import { assertAuthenticated, assertFranchisee } from '~/lib/assert-role';
import { getMustChangePasswordFromCookies } from '~/lib/session-cookies';

export default async function FranchiseeLayout({
  children,
}: {
  children: ReactNode;
}) {
  await assertAuthenticated();
  await assertFranchisee();

  if (await getMustChangePasswordFromCookies()) {
    redirect('/alterar-senha');
  }

  const profile = await getFranchiseeMe();

  return (
    <FranchiseeShell userName={profile.name} userEmail={profile.email}>
      {children}
    </FranchiseeShell>
  );
}
