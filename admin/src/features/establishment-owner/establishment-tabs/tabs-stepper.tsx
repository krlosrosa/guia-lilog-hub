'use client';

import { Check } from 'lucide-react';
import type { KeyboardEvent } from 'react';

import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';
import { cn } from '~/lib/utils';

import {
  getTabDotStatus,
  getTabStepNumber,
  TAB_ORDER,
} from './establishment-tabs.helpers';
import {
  ESTABLISHMENT_TAB_GROUPS,
  type EstablishmentTabGroupId,
} from './establishment-tabs.types';

type EstablishmentTabsStepperProps = {
  activeTabId: EstablishmentTabGroupId;
  establishment: EstablishmentDetailDto;
  onTabChange: (tabId: EstablishmentTabGroupId) => void;
};

export function EstablishmentTabsStepper({
  activeTabId,
  establishment,
  onTabChange,
}: EstablishmentTabsStepperProps) {
  const currentStep = getTabStepNumber(activeTabId);
  const totalSteps = TAB_ORDER.length;

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TAB_ORDER.length - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const nextTabId = TAB_ORDER[nextIndex];
    if (nextTabId) {
      onTabChange(nextTabId);
      const nextGroup = ESTABLISHMENT_TAB_GROUPS.find(
        (group) => group.id === nextTabId,
      );
      if (nextGroup) {
        document.getElementById(nextGroup.tabId)?.focus();
      }
    }
  }

  return (
    <nav
      className="establishment-wizard-rail"
      aria-label="Fluxo do cadastro"
      data-component="EstablishmentTabsStepper"
    >
      <div className="establishment-wizard-rail-heading">
        <p className="text-xs font-semibold text-foreground sm:text-sm">
          Etapa {currentStep} de {totalSteps}
        </p>
        <p className="text-[11px] text-muted-foreground sm:text-xs">
          Clique na etapa que deseja editar
        </p>
      </div>

      <ol
        role="tablist"
        aria-label="Etapas do cadastro"
        aria-orientation="horizontal"
        className="establishment-wizard-steps"
      >
        {ESTABLISHMENT_TAB_GROUPS.map((group, index) => {
          const stepNumber = index + 1;
          const isActive = activeTabId === group.id;
          const dotStatus = getTabDotStatus(group.id, establishment);
          const isComplete = dotStatus === 'done';

          return (
            <li key={group.id} className="establishment-wizard-step">
              <button
                type="button"
                role="tab"
                id={group.tabId}
                aria-controls={group.panelId}
                aria-selected={isActive}
                aria-current={isActive ? 'step' : undefined}
                aria-label={`Ir para ${group.label}`}
                tabIndex={isActive ? 0 : -1}
                className={cn(
                  'establishment-wizard-tab',
                  isActive && 'establishment-wizard-tab-active',
                  isComplete && !isActive && 'establishment-wizard-tab-complete',
                  !isActive && !isComplete && 'establishment-wizard-tab-idle',
                )}
                onClick={() => onTabChange(group.id)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                <span
                  className={cn(
                    'establishment-wizard-tab-badge',
                    isActive && 'establishment-wizard-tab-badge-active',
                    isComplete &&
                      !isActive &&
                      'establishment-wizard-tab-badge-complete',
                  )}
                  aria-hidden="true"
                >
                  {isComplete && !isActive ? (
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                  ) : (
                    stepNumber
                  )}
                </span>
                <span className="establishment-wizard-tab-label">
                  {group.label}
                </span>
                <span className="establishment-wizard-tab-label-short">
                  {group.shortLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
