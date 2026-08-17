import type { ReactNode } from 'react';

import { assertOwnerJourneyAccess } from '~/features/establishment-owner/owner-journey-guard.server';

export default async function EstabelecimentosLayout({
  children,
}: {
  children: ReactNode;
}) {
  await assertOwnerJourneyAccess('/estabelecimentos');

  return children;
}
