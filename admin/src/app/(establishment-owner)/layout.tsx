import type { ReactNode } from 'react';

import { OwnerThemeProvider } from '~/components/OwnerThemeProvider';

export default function EstablishmentOwnerRootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <OwnerThemeProvider>{children}</OwnerThemeProvider>;
}
