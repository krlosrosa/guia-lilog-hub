import { describe, expect, it } from 'vitest';

import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';

import {
  buildMissingMandatorySummary,
  buildEstablishmentEditorHref,
  computeMandatoryProgressPercent,
  countMandatoryCompletion,
  getTabDotStatus,
  getTabPillVariant,
  MANDATORY_COMPLETION_TOTAL,
  resolveInitialTabId,
  resolveTabIdFromHash,
  resumeHintToTabId,
} from './establishment-tabs.helpers';

const baseEstablishment: EstablishmentDetailDto = {
  id: 'est-1',
  name: 'Padaria Nova',
  slug: 'padaria-nova',
  description: null,
  category: null,
  categoryId: null,
  subcategoryId: null,
  categoryName: null,
  subcategoryName: null,
  categorySource: null,
  cep: null,
  street: null,
  number: null,
  complement: null,
  neighborhood: null,
  lat: null,
  lng: null,
  addressCity: null,
  addressState: null,
  phone: null,
  isComplete: false,
  isActive: true,
};

describe('establishment-tabs.helpers', () => {
  it('counts mandatory completion for name-only establishment', () => {
    expect(countMandatoryCompletion(baseEstablishment)).toBe(1);
    expect(computeMandatoryProgressPercent(baseEstablishment)).toBe(25);
    expect(buildMissingMandatorySummary(baseEstablishment)).toBe(
      'Categoria, Endereço, Contato faltando',
    );
  });

  it('returns full progress when all mandatory fields are filled', () => {
    const complete = {
      ...baseEstablishment,
      categoryId: '11111111-1111-4111-8111-111111111111',
      categoryName: 'Alimentação',
      cep: '17010-000',
      street: 'Rua A',
      number: '10',
      neighborhood: 'Centro',
      phone: '14999998888',
      isComplete: true,
    };

    expect(countMandatoryCompletion(complete)).toBe(MANDATORY_COMPLETION_TOTAL);
    expect(computeMandatoryProgressPercent(complete)).toBe(100);
  });

  it('maps tab dot and pill variants', () => {
    expect(getTabDotStatus('identity', baseEstablishment)).toBe('done');
    expect(getTabDotStatus('media', baseEstablishment)).toBe('optional');
    expect(getTabDotStatus('profile', baseEstablishment)).toBe('pending');

    expect(getTabPillVariant('identity', 'identity', baseEstablishment)).toBe(
      'active',
    );
    expect(getTabPillVariant('profile', 'identity', baseEstablishment)).toBe(
      'idle',
    );
  });

  it('starts editor on profile when name is filled but address is missing', () => {
    expect(resolveInitialTabId(baseEstablishment)).toBe('profile');
  });

  it('starts editor on contact when profile is complete but phone is missing', () => {
    expect(
      resolveInitialTabId({
        ...baseEstablishment,
        categoryId: '11111111-1111-4111-8111-111111111111',
        cep: '17010000',
        street: 'Rua A',
        number: '10',
        neighborhood: 'Centro',
      }),
    ).toBe('contact');
  });

  it('starts editor on identity when establishment is fully complete', () => {
    expect(
      resolveInitialTabId({
        ...baseEstablishment,
        categoryId: '11111111-1111-4111-8111-111111111111',
        cep: '17010000',
        street: 'Rua A',
        number: '10',
        neighborhood: 'Centro',
        phone: '14999998888',
        isComplete: true,
      }),
    ).toBe('identity');
  });

  it('builds editor href with hash for resume tab', () => {
    expect(buildEstablishmentEditorHref('est-1', 'profile')).toBe(
      '/estabelecimentos/est-1#perfil',
    );
    expect(buildEstablishmentEditorHref('est-1', 'hours')).toBe(
      '/estabelecimentos/est-1#horario',
    );
    expect(buildEstablishmentEditorHref('est-1', 'contact')).toBe(
      '/estabelecimentos/est-1#contato',
    );
  });

  it('maps resume hint to tab id', () => {
    expect(resumeHintToTabId('hours-contact')).toBe('contact');
    expect(resumeHintToTabId('profile')).toBe('profile');
    expect(resumeHintToTabId(null)).toBe('profile');
  });

  it('resolves legacy hours-contact hash to contact tab', () => {
    expect(resolveTabIdFromHash('#hours-contact')).toBe('contact');
    expect(resolveTabIdFromHash('#horario')).toBe('hours');
    expect(resolveTabIdFromHash('#contato')).toBe('contact');
  });
});
