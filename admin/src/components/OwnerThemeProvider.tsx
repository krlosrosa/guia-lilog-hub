import type { ReactNode } from 'react';

type OwnerThemeProviderProps = {
  children: ReactNode;
};

export function OwnerThemeProvider({ children }: OwnerThemeProviderProps) {
  return (
    <div data-theme="owner" className="owner-theme min-h-dvh">
      {children}
    </div>
  );
}
