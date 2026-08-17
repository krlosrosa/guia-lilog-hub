import type { ReactNode } from 'react';

import {
  PwaBottomNav,
  type PwaNavTab,
} from '~/components/ui/PwaBottomNav';
import { PwaHeader } from '~/components/ui/PwaHeader';
import { cn } from '~/lib/utils';

interface PwaShellProps {
  cityName: string;
  hostname?: string | null;
  activeTab?: PwaNavTab;
  mainClassName?: string;
  headerClassName?: string;
  hideHeader?: boolean;
  children: ReactNode;
}

export function PwaShell({
  cityName,
  hostname,
  activeTab = 'home',
  mainClassName,
  headerClassName,
  hideHeader = false,
  children,
}: PwaShellProps) {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-background sm:min-h-full sm:max-h-[844px] sm:rounded-[2rem] sm:border sm:border-border sm:shadow-2xl">
      {hideHeader ? null : (
        <PwaHeader
          cityName={cityName}
          hostname={hostname}
          className={headerClassName}
        />
      )}
      <main
        className={cn(
          'flex-1 overflow-y-auto overscroll-contain pb-6',
          mainClassName ?? 'px-4 py-4',
        )}
      >
        {children}
      </main>
      <PwaBottomNav activeTab={activeTab} />
    </div>
  );
}
