import { Test } from '@nestjs/testing';

import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { EstablishmentTaxonomyFacade } from '~/modules/discovery/application/facades/establishment-taxonomy.facade';
import {
  resolveTaxonomySuggestion,
  SuggestEstablishmentFieldUseCase,
} from '~/modules/establishments/application/suggest-establishment-field.use-case';
import {
  AI_SUGGESTION_INVALID_OUTPUT_REASON,
  AI_SUGGESTION_PROMPT_REQUIRED_REASON,
  AI_SUGGESTION_UNAVAILABLE_REASON,
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('SuggestEstablishmentFieldUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';
  const rootCategoryId = '55555555-5555-4555-8555-555555555555';
  const subCategoryId = '77777777-7777-4777-8777-777777777777';
  const attrId = '88888888-8888-4888-8888-888888888888';

  let useCase: SuggestEstablishmentFieldUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let generate: ReturnType<typeof vi.fn>;
  let listOptions: ReturnType<typeof vi.fn>;

  const scopedInput = {
    establishmentId,
    ownerId,
    cityId,
  };

  const establishment = new Establishment({
    id: establishmentId,
    ownerId,
    cityId,
    name: 'Padaria Central',
    slug: 'padaria-central',
    description: 'Pães artesanais',
  });

  beforeEach(async () => {
    findById = vi.fn();
    generate = vi.fn();
    listOptions = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        SuggestEstablishmentFieldUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById },
        },
        {
          provide: AiTextProviderPort,
          useValue: { generate },
        },
        {
          provide: EstablishmentTaxonomyFacade,
          useValue: { listOptions },
        },
      ],
    }).compile();

    useCase = moduleRef.get(SuggestEstablishmentFieldUseCase);
  });

  it('returns AI_SUGGESTION_PROMPT_REQUIRED for empty prompt', async () => {
    const result = await useCase.execute({
      ...scopedInput,
      field: 'description',
      prompt: '   ',
    });

    expect(result).toEqual({
      success: false,
      reason: AI_SUGGESTION_PROMPT_REQUIRED_REASON,
    });
  });

  it('returns ESTABLISHMENT_NOT_FOUND when establishment is missing', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({
      ...scopedInput,
      field: 'description',
      prompt: 'Descreva minha padaria',
    });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });
  });

  it('returns ESTABLISHMENT_FORBIDDEN for cross-owner access', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId: '99999999-9999-4999-8999-999999999999',
        cityId,
        name: 'Outro',
        slug: 'outro',
      }),
    );

    const result = await useCase.execute({
      ...scopedInput,
      field: 'description',
      prompt: 'Descreva minha padaria',
    });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });
  });

  it('returns description suggestion without persisting', async () => {
    findById.mockResolvedValue(establishment);
    generate.mockResolvedValue({
      description: 'Padaria artesanal no centro da cidade.',
    });

    const result = await useCase.execute({
      ...scopedInput,
      field: 'description',
      prompt: 'Somos uma padaria artesanal no centro',
    });

    expect(result).toEqual({
      success: true,
      field: 'description',
      suggestion: {
        description: 'Padaria artesanal no centro da cidade.',
      },
    });
  });

  it('does not send the address in the description briefing', async () => {
    findById.mockResolvedValue(establishment);
    generate.mockResolvedValue({
      description: 'Padaria artesanal no centro da cidade.',
    });

    await useCase.execute({
      ...scopedInput,
      field: 'description',
      prompt: 'Somos uma padaria artesanal no centro',
    });

    const call = generate.mock.calls[0]?.[0] as {
      briefing: Array<{ slot: string }>;
      systemPrompt: string;
    };
    expect(call.briefing.some((item) => item.slot === 'address')).toBe(false);
  });

  it('returns AI_SUGGESTION_UNAVAILABLE when provider fails', async () => {
    findById.mockResolvedValue(establishment);
    generate.mockRejectedValue(
      new AiProviderError('timeout', 'AI_PROVIDER_TIMEOUT'),
    );

    const result = await useCase.execute({
      ...scopedInput,
      field: 'description',
      prompt: 'Descreva minha padaria',
    });

    expect(result).toEqual({
      success: false,
      reason: AI_SUGGESTION_UNAVAILABLE_REASON,
    });
  });

  const closedDay = { closed: true, intervals: [] as Array<{ open: string; close: string }> };

  it('returns AI_SUGGESTION_INVALID_OUTPUT when hours fail BusinessHoursValue', async () => {
    findById.mockResolvedValue(establishment);
    generate.mockResolvedValue({
      monday: { closed: false, intervals: [{ open: '18:00', close: '09:00' }] },
      tuesday: closedDay,
      wednesday: closedDay,
      thursday: closedDay,
      friday: closedDay,
      saturday: closedDay,
      sunday: closedDay,
    });

    const result = await useCase.execute({
      ...scopedInput,
      field: 'hours',
      prompt: 'Segunda 18 às 9',
    });

    expect(result).toEqual({
      success: false,
      reason: AI_SUGGESTION_INVALID_OUTPUT_REASON,
    });
  });

  it('returns valid business hours suggestion', async () => {
    findById.mockResolvedValue(establishment);
    generate.mockResolvedValue({
      monday: { closed: false, intervals: [{ open: '09:00', close: '18:00' }] },
      tuesday: closedDay,
      wednesday: closedDay,
      thursday: closedDay,
      friday: closedDay,
      saturday: closedDay,
      sunday: { closed: true, intervals: [] },
    });

    const result = await useCase.execute({
      ...scopedInput,
      field: 'hours',
      prompt: 'Segunda 9-18, demais dias fechado',
    });

    expect(result.success).toBe(true);
    if (result.success && result.field === 'hours') {
      expect(result.suggestion.businessHours).toEqual({
        monday: { intervals: [{ open: '09:00', close: '18:00' }] },
        tuesday: { closed: true },
        wednesday: { closed: true },
        thursday: { closed: true },
        friday: { closed: true },
        saturday: { closed: true },
        sunday: { closed: true },
      });
    }
  });

  it('returns taxonomy suggestion resolved to city taxonomy IDs', async () => {
    findById.mockResolvedValue(establishment);
    listOptions.mockResolvedValue({
      categories: [
        {
          id: rootCategoryId,
          name: 'Alimentação',
          slug: 'alimentacao',
          parentId: null,
          scope: 'GLOBAL',
        },
        {
          id: subCategoryId,
          name: 'Padaria',
          slug: 'padaria',
          parentId: rootCategoryId,
          scope: 'GLOBAL',
        },
      ],
      attributes: [
        {
          id: attrId,
          name: 'Delivery',
          slug: 'delivery',
          scope: 'GLOBAL',
          categoryIds: [subCategoryId],
        },
      ],
    });
    generate.mockResolvedValue({
      categorySlug: 'alimentacao',
      subcategorySlug: 'padaria',
      attributeSlugs: ['delivery'],
    });

    const result = await useCase.execute({
      ...scopedInput,
      field: 'taxonomy',
      prompt: 'Somos uma padaria com delivery',
    });

    expect(result).toEqual({
      success: true,
      field: 'taxonomy',
      suggestion: {
        categoryId: rootCategoryId,
        categoryName: 'Alimentação',
        subcategoryId: subCategoryId,
        subcategoryName: 'Padaria',
        attributes: [{ id: attrId, name: 'Delivery' }],
      },
    });
  });
});

describe('resolveTaxonomySuggestion', () => {
  const rootCategoryId = '55555555-5555-4555-8555-555555555555';
  const subCategoryId = '77777777-7777-4777-8777-777777777777';
  const attrId = '88888888-8888-4888-8888-888888888888';

  const categories = [
    {
      id: rootCategoryId,
      name: 'Alimentação',
      slug: 'alimentacao',
      parentId: null,
      scope: 'GLOBAL' as const,
    },
    {
      id: subCategoryId,
      name: 'Padaria',
      slug: 'padaria',
      parentId: rootCategoryId,
      scope: 'GLOBAL' as const,
    },
  ];

  const attributes = [
    {
      id: attrId,
      name: 'Delivery',
      slug: 'delivery',
      scope: 'GLOBAL' as const,
      categoryIds: [subCategoryId],
    },
  ];

  it('discards unknown category slug', () => {
    const result = resolveTaxonomySuggestion(
      {
        categorySlug: 'inexistente',
        subcategorySlug: null,
        attributeSlugs: [],
      },
      categories,
      attributes,
    );

    expect(result.categoryId).toBeNull();
    expect(result.attributes).toEqual([]);
  });

  it('degrades to root when subcategory is required but missing', () => {
    const result = resolveTaxonomySuggestion(
      {
        categorySlug: 'alimentacao',
        subcategorySlug: null,
        attributeSlugs: [],
      },
      categories,
      attributes,
    );

    expect(result).toEqual({
      categoryId: rootCategoryId,
      categoryName: 'Alimentação',
      subcategoryId: null,
      subcategoryName: null,
      attributes: [],
    });
  });

  it('removes attributes outside leaf category', () => {
    const result = resolveTaxonomySuggestion(
      {
        categorySlug: 'alimentacao',
        subcategorySlug: 'padaria',
        attributeSlugs: ['delivery', 'inexistente'],
      },
      categories,
      attributes,
    );

    expect(result.attributes).toEqual([{ id: attrId, name: 'Delivery' }]);
  });
});
