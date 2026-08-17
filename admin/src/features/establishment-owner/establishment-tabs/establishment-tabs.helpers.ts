import type {
  EstablishmentDetailDto,
  EstablishmentResumeGroupHint,
} from '~/features/establishment-owner/establishment.types';

import type {
  EstablishmentTabGroupId,
  TabDotStatus,
  TabPillVariant,
} from './establishment-tabs.types';

export const MANDATORY_COMPLETION_TOTAL = 4;

export const TAB_ORDER: EstablishmentTabGroupId[] = [
  'identity',
  'media',
  'profile',
  'hours',
  'contact',
];

const TAB_HASH_FROM_ID: Record<EstablishmentTabGroupId, string> = {
  identity: 'identidade',
  media: 'midia',
  profile: 'perfil',
  hours: 'horario',
  contact: 'contato',
};

const TAB_ID_FROM_HASH: Record<string, EstablishmentTabGroupId> = {
  identidade: 'identity',
  identity: 'identity',
  midia: 'media',
  media: 'media',
  perfil: 'profile',
  profile: 'profile',
  horario: 'hours',
  hours: 'hours',
  contato: 'contact',
  contact: 'contact',
  'hours-contact': 'contact',
};

function hasFilledText(value: string | null | undefined): boolean {
  return value !== null && value !== undefined && value.trim().length > 0;
}

function hasCompleteAddress(establishment: EstablishmentDetailDto): boolean {
  return (
    hasFilledText(establishment.cep) &&
    hasFilledText(establishment.street) &&
    hasFilledText(establishment.number) &&
    hasFilledText(establishment.neighborhood)
  );
}

function hasBusinessHours(establishment: EstablishmentDetailDto): boolean {
  return (
    establishment.businessHours != null &&
    Object.keys(establishment.businessHours).length > 0
  );
}

export function isMandatoryNameComplete(
  establishment: EstablishmentDetailDto,
): boolean {
  return hasFilledText(establishment.name);
}

export function isMandatoryCategoryComplete(
  establishment: EstablishmentDetailDto,
): boolean {
  return hasFilledText(establishment.categoryId);
}

export function isMandatoryAddressComplete(
  establishment: EstablishmentDetailDto,
): boolean {
  return hasCompleteAddress(establishment);
}

export function isMandatoryContactComplete(
  establishment: EstablishmentDetailDto,
): boolean {
  return hasFilledText(establishment.phone);
}

export function countMandatoryCompletion(
  establishment: EstablishmentDetailDto,
): number {
  let count = 0;

  if (isMandatoryNameComplete(establishment)) {
    count += 1;
  }
  if (isMandatoryCategoryComplete(establishment)) {
    count += 1;
  }
  if (isMandatoryAddressComplete(establishment)) {
    count += 1;
  }
  if (isMandatoryContactComplete(establishment)) {
    count += 1;
  }

  return count;
}

export function computeMandatoryProgressPercent(
  establishment: EstablishmentDetailDto,
): number {
  return Math.round(
    (countMandatoryCompletion(establishment) / MANDATORY_COMPLETION_TOTAL) *
      100,
  );
}

export function buildMissingMandatorySummary(
  establishment: EstablishmentDetailDto,
): string {
  const missing: string[] = [];

  if (!isMandatoryCategoryComplete(establishment)) {
    missing.push('Categoria');
  }
  if (!isMandatoryAddressComplete(establishment)) {
    missing.push('Endereço');
  }
  if (!isMandatoryContactComplete(establishment)) {
    missing.push('Contato');
  }

  if (missing.length === 0) {
    return 'Quase lá — revise os dados se precisar';
  }

  return `${missing.join(', ')} faltando`;
}

export function getTabDotStatus(
  tabId: EstablishmentTabGroupId,
  establishment: EstablishmentDetailDto,
): TabDotStatus {
  switch (tabId) {
    case 'identity':
      return isMandatoryNameComplete(establishment) ? 'done' : 'pending';
    case 'media':
      return 'optional';
    case 'profile':
      return isMandatoryCategoryComplete(establishment) &&
        isMandatoryAddressComplete(establishment)
        ? 'done'
        : 'pending';
    case 'hours':
      return hasBusinessHours(establishment) ? 'done' : 'optional';
    case 'contact':
      return isMandatoryContactComplete(establishment) ? 'done' : 'pending';
  }
}

export function getTabPillVariant(
  tabId: EstablishmentTabGroupId,
  activeTabId: EstablishmentTabGroupId,
  establishment: EstablishmentDetailDto,
): TabPillVariant {
  if (tabId === activeTabId) {
    return 'active';
  }

  if (getTabDotStatus(tabId, establishment) === 'done') {
    return 'done';
  }

  return 'idle';
}

export function resolveInitialTabId(
  establishment: EstablishmentDetailDto,
): EstablishmentTabGroupId {
  if (!isMandatoryNameComplete(establishment)) {
    return 'identity';
  }

  if (
    !isMandatoryCategoryComplete(establishment) ||
    !isMandatoryAddressComplete(establishment)
  ) {
    return 'profile';
  }

  if (!isMandatoryContactComplete(establishment)) {
    return 'contact';
  }

  return 'identity';
}

export function getTabHash(tabId: EstablishmentTabGroupId): string {
  return TAB_HASH_FROM_ID[tabId];
}

export function resolveTabIdFromHash(hash: string): EstablishmentTabGroupId | null {
  const normalized = hash.replace(/^#/, '').toLowerCase();
  return TAB_ID_FROM_HASH[normalized] ?? null;
}

export function buildEstablishmentEditorHref(
  establishmentId: string,
  tabId?: EstablishmentTabGroupId,
): string {
  const base = `/estabelecimentos/${establishmentId}`;

  if (!tabId) {
    return base;
  }

  return `${base}#${getTabHash(tabId)}`;
}

export function resumeHintToTabId(
  hint: EstablishmentResumeGroupHint,
): EstablishmentTabGroupId {
  if (hint === 'hours-contact') {
    return 'contact';
  }

  return 'profile';
}

export function getNextTabId(
  tabId: EstablishmentTabGroupId,
): EstablishmentTabGroupId | null {
  const index = TAB_ORDER.indexOf(tabId);

  if (index < 0 || index >= TAB_ORDER.length - 1) {
    return null;
  }

  return TAB_ORDER[index + 1] ?? null;
}

export function getPreviousTabId(
  tabId: EstablishmentTabGroupId,
): EstablishmentTabGroupId | null {
  const index = TAB_ORDER.indexOf(tabId);

  if (index <= 0) {
    return null;
  }

  return TAB_ORDER[index - 1] ?? null;
}

export function getTabStepNumber(tabId: EstablishmentTabGroupId): number {
  return TAB_ORDER.indexOf(tabId) + 1;
}
