'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';

import { Button } from '~/components/ui/button';
import {
  getNextTabId,
  getPreviousTabId,
} from '~/features/establishment-owner/establishment-tabs/establishment-tabs.helpers';
import { getEstablishmentTabNavLabels } from '~/features/establishment-owner/establishment-tabs/establishment-editor.helpers';
import type { EstablishmentTabGroupId } from '~/features/establishment-owner/establishment-tabs/establishment-tabs.types';
import { cn } from '~/lib/utils';

type EstablishmentTabNavProps = {
  activeTabId: EstablishmentTabGroupId;
  onTabChange: (tabId: EstablishmentTabGroupId) => void;
  className?: string;
};

export function EstablishmentTabNav({
  activeTabId,
  onTabChange,
  className,
}: EstablishmentTabNavProps) {
  const previousTabId = getPreviousTabId(activeTabId);
  const nextTabId = getNextTabId(activeTabId);
  const { previous: previousLabel, next: nextLabel } =
    getEstablishmentTabNavLabels(activeTabId);

  if (!previousTabId && !nextTabId) {
    return null;
  }

  return (
    <nav
      aria-label="Navegação entre etapas"
      className={cn(
        'establishment-wizard-nav flex items-center justify-between gap-3 pt-8',
        className,
      )}
      data-component="EstablishmentTabNav"
    >
      {previousTabId && previousLabel ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px] rounded-xl"
          onClick={() => onTabChange(previousTabId)}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {previousLabel}
        </Button>
      ) : (
        <span aria-hidden="true" />
      )}

      {nextTabId && nextLabel ? (
        <Button
          type="button"
          variant="ghost"
          className="min-h-[44px] rounded-xl text-primary"
          onClick={() => onTabChange(nextTabId)}
        >
          {nextLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : null}
    </nav>
  );
}
