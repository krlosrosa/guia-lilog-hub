import type { EstablishmentTabGroupId } from './establishment-tabs.types';
import {
  ESTABLISHMENT_TAB_GROUP_META,
  ESTABLISHMENT_TAB_GROUPS,
} from './establishment-tabs.types';
import {
  getNextTabId,
  getPreviousTabId,
  getTabStepNumber,
  TAB_ORDER,
} from './establishment-tabs.helpers';

type EstablishmentTabNavLabels = {
  previous?: string | null;
  next?: string | null;
};

function getTabShortLabel(tabId: EstablishmentTabGroupId): string {
  const group = ESTABLISHMENT_TAB_GROUPS.find((item) => item.id === tabId);
  return group?.shortLabel ?? ESTABLISHMENT_TAB_GROUP_META[tabId].title;
}

export function getEstablishmentTabNavLabels(
  activeTabId: EstablishmentTabGroupId,
): EstablishmentTabNavLabels {
  const previousTabId = getPreviousTabId(activeTabId);
  const nextTabId = getNextTabId(activeTabId);

  return {
    previous: previousTabId ? getTabShortLabel(previousTabId) : null,
    next: nextTabId ? getTabShortLabel(nextTabId) : null,
  };
}

export function getEstablishmentTabProgress(activeTabId: EstablishmentTabGroupId): {
  current: number;
  total: number;
} {
  return {
    current: getTabStepNumber(activeTabId),
    total: TAB_ORDER.length,
  };
}

export function buildPublicEstablishmentPreviewUrl(input: {
  hostname: string | null;
  establishmentId: string;
}): string | null {
  if (!input.hostname) {
    return null;
  }

  const isLocalhost = input.hostname.includes('localhost');
  const origin = isLocalhost
    ? `http://${input.hostname}:3003`
    : `https://${input.hostname}`;

  return `${origin}/estabelecimentos/${input.establishmentId}`;
}
