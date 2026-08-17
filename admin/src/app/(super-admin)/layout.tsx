import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AdminShell } from '~/components/layouts/admin-shell';
import {
  assertAuthenticated,
  assertSuperAdmin,
} from '~/lib/assert-role';
import { getMustChangePasswordFromCookies } from '~/lib/session-cookies';

export default async function SuperAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await assertAuthenticated();
  await assertSuperAdmin();

  if (await getMustChangePasswordFromCookies()) {
    redirect('/alterar-senha');
  }

  return <AdminShell userEmail={user.email}>{children}</AdminShell>;
}
