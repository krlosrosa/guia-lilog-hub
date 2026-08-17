'use client';

import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

type AdminPageProps = {
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
};

export function AdminPage({ children, className, 'data-testid': testId }: AdminPageProps) {
  return (
    <div
      className={cn('admin-page-enter space-y-6', className)}
      data-testid={testId}
    >
      {children}
    </div>
  );
}
