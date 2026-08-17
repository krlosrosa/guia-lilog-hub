import { CompletenessService } from '~/modules/establishments/domain/completeness.service';
import type { CompletenessInput } from '~/modules/establishments/domain/completeness.service';

describe('CompletenessService', () => {
  const completeInput: CompletenessInput = {
    name: 'Padaria Central',
    categoryId: '11111111-1111-4111-8111-111111111111',
    cep: '17015010',
    street: 'Av. Nações Unidas',
    number: '100',
    neighborhood: 'Centro',
    phone: '14999998888',
  };

  it.each([
    {
      label: 'all required fields filled',
      input: completeInput,
      expected: true,
    },
    {
      label: 'missing category',
      input: { ...completeInput, categoryId: null },
      expected: false,
    },
    {
      label: 'missing phone',
      input: { ...completeInput, phone: null },
      expected: false,
    },
    {
      label: 'missing cep',
      input: { ...completeInput, cep: null },
      expected: false,
    },
    {
      label: 'missing street',
      input: { ...completeInput, street: null },
      expected: false,
    },
    {
      label: 'missing number',
      input: { ...completeInput, number: null },
      expected: false,
    },
    {
      label: 'missing neighborhood',
      input: { ...completeInput, neighborhood: null },
      expected: false,
    },
    {
      label: 'only name filled (RF13 create)',
      input: {
        name: 'Padaria Central',
        categoryId: null,
        cep: null,
        street: null,
        number: null,
        neighborhood: null,
        phone: null,
      },
      expected: false,
    },
  ])('isComplete returns $expected when $label', ({ input, expected }) => {
    expect(CompletenessService.isComplete(input)).toBe(expected);
  });

  it.each([
    {
      label: 'name only',
      input: {
        name: 'Padaria Central',
        categoryId: null,
        cep: null,
        street: null,
        number: null,
        neighborhood: null,
        phone: null,
      },
      missingSections: ['profile', 'hours-contact'],
      resumeGroupHint: 'profile' as const,
    },
    {
      label: 'profile complete, phone missing',
      input: {
        name: 'Padaria Central',
        categoryId: '11111111-1111-4111-8111-111111111111',
        cep: '17015010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
        phone: null,
      },
      missingSections: ['hours-contact'],
      resumeGroupHint: 'hours-contact' as const,
    },
    {
      label: 'fully complete',
      input: completeInput,
      missingSections: [],
      resumeGroupHint: null,
    },
  ])(
    'evaluate returns missing sections and resume hint for $label',
    ({ input, missingSections, resumeGroupHint }) => {
      const result = CompletenessService.evaluate(input);

      expect(result.isComplete).toBe(missingSections.length === 0);
      expect(result.missingSections).toEqual(missingSections);
      expect(result.resumeGroupHint).toBe(resumeGroupHint);
    },
  );
});
