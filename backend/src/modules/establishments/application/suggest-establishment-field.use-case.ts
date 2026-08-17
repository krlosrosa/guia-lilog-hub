import { Injectable } from '@nestjs/common';
import type { z } from 'zod';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { EstablishmentTaxonomyFacade } from '~/modules/discovery/application/facades/establishment-taxonomy.facade';
import type {
  EffectiveAttributeForCategoryRow,
  EffectiveCategoryTreeRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { EstablishmentClassificationService } from '~/modules/discovery/domain/establishment-classification.service';
import {
  descriptionSuggestionSchema,
  hoursSuggestionSchema,
  taxonomySuggestionSchema,
  type ResolvedTaxonomySuggestion,
} from '~/modules/establishments/application/ai-suggestion.schema';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { mapAiSuggestionProviderError } from '~/modules/establishments/application/helpers/map-ai-suggestion-error';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import {
  BusinessHoursValue,
  type BusinessHours,
} from '~/modules/establishments/domain/business-hours.vo';
import {
  AI_SUGGESTION_INVALID_OUTPUT_REASON,
  AI_SUGGESTION_PROMPT_REQUIRED_REASON,
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
  type AiSuggestionFailureReason,
  type EstablishmentFailureReason,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { Establishment } from '~/modules/establishments/domain/establishment.entity';

const MAX_SCHEMA_RETRIES = 2;
const MAX_PROMPT_LENGTH = 2000;

export type SuggestField = 'description' | 'taxonomy' | 'hours';

export interface SuggestEstablishmentFieldInput extends EstablishmentScopedInput {
  field: SuggestField;
  prompt: string;
}

type SuggestEstablishmentFieldSuccessOutput =
  | {
      success: true;
      field: 'description';
      suggestion: { description: string };
    }
  | {
      success: true;
      field: 'taxonomy';
      suggestion: ResolvedTaxonomySuggestion;
    }
  | {
      success: true;
      field: 'hours';
      suggestion: { businessHours: BusinessHours };
    };

export type SuggestEstablishmentFieldOutput =
  | SuggestEstablishmentFieldSuccessOutput
  | {
      success: false;
      reason: EstablishmentFailureReason | AiSuggestionFailureReason;
    };

@Injectable()
export class SuggestEstablishmentFieldUseCase extends AbstractUseCase<
  SuggestEstablishmentFieldInput,
  SuggestEstablishmentFieldOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly aiTextProvider: AiTextProviderPort,
    private readonly establishmentTaxonomyFacade: EstablishmentTaxonomyFacade,
  ) {
    super();
  }

  async execute(
    input: SuggestEstablishmentFieldInput,
  ): Promise<SuggestEstablishmentFieldOutput> {
    const prompt = input.prompt.trim();

    if (!prompt) {
      return { success: false, reason: AI_SUGGESTION_PROMPT_REQUIRED_REASON };
    }

    if (prompt.length > MAX_PROMPT_LENGTH) {
      return { success: false, reason: AI_SUGGESTION_INVALID_OUTPUT_REASON };
    }

    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    const briefing = buildEstablishmentBriefing(resolved.establishment);

    switch (input.field) {
      case 'description':
        return this.suggestDescription(resolved.establishment, briefing, prompt);
      case 'hours':
        return this.suggestHours(resolved.establishment, briefing, prompt);
      case 'taxonomy':
        return this.suggestTaxonomy(
          resolved.establishment,
          briefing,
          prompt,
          input.cityId,
        );
      default:
        return { success: false, reason: AI_SUGGESTION_INVALID_OUTPUT_REASON };
    }
  }

  private async suggestDescription(
    establishment: Establishment,
    briefing: Array<{ slot: string; question: string; value: string }>,
    prompt: string,
  ): Promise<SuggestEstablishmentFieldOutput> {
    const descriptionBriefing = briefing.filter(
      (item) => item.slot !== 'address',
    );

    const generated = await this.generateWithSchema(
      {
        systemPrompt:
          'Você ajuda donos de estabelecimentos comerciais a escrever descrições curtas e convidativas em português do Brasil. Descreva apenas o que o negócio oferece: produtos, serviços, diferenciais e ambiente. NÃO inclua endereço, rua, número, bairro, telefone, e-mail nem outros dados de contato ou localização no texto — a descrição é sobre o negócio, não sobre onde ele fica. Responda apenas com JSON válido conforme o schema.',
        briefing: descriptionBriefing,
        directInstruction: prompt,
        outputSchema: descriptionSuggestionSchema,
      },
    );

    if (!generated.success) {
      return generated;
    }

    return {
      success: true,
      field: 'description',
      suggestion: { description: generated.data.description },
    };
  }

  private async suggestHours(
    establishment: Establishment,
    briefing: Array<{ slot: string; question: string; value: string }>,
    prompt: string,
  ): Promise<SuggestEstablishmentFieldOutput> {
    const generated = await this.generateWithSchema(
      {
        systemPrompt:
          'Converta a descrição de funcionamento em horários por dia da semana. Sempre inclua os 7 dias (monday–sunday). Para CADA dia retorne { "closed": boolean, "intervals": [{ "open", "close" }] }. Dia fechado: closed=true e intervals=[]. Dia aberto: closed=false e liste os intervalos no formato HH:mm, com open < close e sem sobreposição. Responda apenas com JSON válido.',
        briefing,
        directInstruction: prompt,
        outputSchema: hoursSuggestionSchema,
      },
    );

    if (!generated.success) {
      return generated;
    }

    try {
      const businessHours = BusinessHoursValue.create(
        toBusinessHours(generated.data),
      ).toPlain();
      return {
        success: true,
        field: 'hours',
        suggestion: { businessHours },
      };
    } catch {
      return { success: false, reason: AI_SUGGESTION_INVALID_OUTPUT_REASON };
    }
  }

  private async suggestTaxonomy(
    establishment: Establishment,
    briefing: Array<{ slot: string; question: string; value: string }>,
    prompt: string,
    cityId: string,
  ): Promise<SuggestEstablishmentFieldOutput> {
    const options = await this.establishmentTaxonomyFacade.listOptions(cityId);
    const taxonomyContext = formatTaxonomyForPrompt(
      options.categories,
      options.attributes,
    );

    const generated = await this.generateWithSchema(
      {
        systemPrompt:
          'Sugira categoria, subcategoria e atributos para o estabelecimento usando APENAS os slugs listados na taxonomia efetiva da cidade. Nunca invente slugs. Responda apenas com JSON válido.',
        briefing: [
          ...briefing,
          {
            slot: 'taxonomy',
            question: 'Taxonomia efetiva da cidade (slug: nome)',
            value: taxonomyContext,
          },
        ],
        directInstruction: prompt,
        outputSchema: taxonomySuggestionSchema,
      },
    );

    if (!generated.success) {
      return generated;
    }

    const suggestion = resolveTaxonomySuggestion(
      generated.data,
      options.categories,
      options.attributes,
    );

    return {
      success: true,
      field: 'taxonomy',
      suggestion,
    };
  }

  private async generateWithSchema<TSchema extends z.ZodType>(
    input: {
      systemPrompt: string;
      briefing: Array<{ slot: string; question: string; value: string }>;
      directInstruction: string;
      outputSchema: TSchema;
    },
  ): Promise<
    | { success: true; data: z.infer<TSchema> }
    | { success: false; reason: AiSuggestionFailureReason }
  > {
    let generated: z.infer<TSchema> | null = null;

    try {
      for (let attempt = 0; attempt <= MAX_SCHEMA_RETRIES; attempt += 1) {
        const candidate = await this.aiTextProvider.generate({
          systemPrompt: input.systemPrompt,
          briefing: input.briefing,
          directInstruction: input.directInstruction,
          outputSchema: input.outputSchema,
        });

        const parsed = input.outputSchema.safeParse(candidate);
        if (parsed.success) {
          generated = parsed.data;
          break;
        }
      }
    } catch (error) {
      if (error instanceof AiProviderError) {
        return { success: false, reason: mapAiSuggestionProviderError(error) };
      }
      throw error;
    }

    if (!generated) {
      return { success: false, reason: AI_SUGGESTION_INVALID_OUTPUT_REASON };
    }

    return { success: true, data: generated };
  }
}

function toBusinessHours(
  raw: z.infer<typeof hoursSuggestionSchema>,
): BusinessHours {
  const result: BusinessHours = {};
  const entries = Object.entries(raw) as Array<
    [keyof BusinessHours, { closed: boolean; intervals: Array<{ open: string; close: string }> }]
  >;

  for (const [day, value] of entries) {
    result[day] =
      value.closed || value.intervals.length === 0
        ? { closed: true }
        : { intervals: value.intervals };
  }

  return result;
}

function buildEstablishmentBriefing(
  establishment: Establishment,
): Array<{ slot: string; question: string; value: string }> {
  return [
    {
      slot: 'name',
      question: 'Nome do estabelecimento',
      value: establishment.name,
    },
    {
      slot: 'description',
      question: 'Descrição atual',
      value: establishment.description ?? '',
    },
    {
      slot: 'category',
      question: 'Categoria atual',
      value: establishment.categoryName ?? '',
    },
    {
      slot: 'address',
      question: 'Endereço',
      value: establishment.addressSummary() ?? '',
    },
  ];
}

function formatTaxonomyForPrompt(
  categories: EffectiveCategoryTreeRow[],
  attributes: EffectiveAttributeForCategoryRow[],
): string {
  const roots = categories.filter((category) => category.parentId === null);
  const lines: string[] = [];

  for (const root of roots) {
    lines.push(`Categoria: ${root.slug} (${root.name})`);
    const children = categories.filter(
      (category) => category.parentId === root.id,
    );
    for (const child of children) {
      lines.push(`  Subcategoria: ${child.slug} (${child.name})`);
      const attrs = attributes.filter((attribute) =>
        attribute.categoryIds.includes(child.id),
      );
      for (const attribute of attrs) {
        lines.push(`    Atributo: ${attribute.slug} (${attribute.name})`);
      }
    }

    if (children.length === 0) {
      const attrs = attributes.filter((attribute) =>
        attribute.categoryIds.includes(root.id),
      );
      for (const attribute of attrs) {
        lines.push(`  Atributo: ${attribute.slug} (${attribute.name})`);
      }
    }
  }

  return lines.join('\n');
}

function findCategoryBySlug(
  categories: EffectiveCategoryTreeRow[],
  slug: string | null,
  parentId: string | null,
): EffectiveCategoryTreeRow | null {
  if (!slug) {
    return null;
  }

  const normalized = slug.trim().toLowerCase();
  return (
    categories.find(
      (category) =>
        category.slug.toLowerCase() === normalized &&
        category.parentId === parentId,
    ) ?? null
  );
}

function resolveAttributeIdsFromSlugs(
  attributeSlugs: string[],
  attributes: EffectiveAttributeForCategoryRow[],
  leafCategoryId: string,
): string[] {
  const allowed = attributes.filter((attribute) =>
    attribute.categoryIds.includes(leafCategoryId),
  );
  const ids: string[] = [];

  for (const slug of attributeSlugs) {
    const normalized = slug.trim().toLowerCase();
    const match = allowed.find(
      (attribute) => attribute.slug.toLowerCase() === normalized,
    );
    if (match && !ids.includes(match.id)) {
      ids.push(match.id);
    }
  }

  return ids;
}

function buildResolvedTaxonomySuggestion(
  categories: EffectiveCategoryTreeRow[],
  attributes: EffectiveAttributeForCategoryRow[],
  categoryId: string,
  subcategoryId: string | null,
  attributeIds: string[],
): ResolvedTaxonomySuggestion {
  const root = categories.find(
    (category) => category.id === categoryId && category.parentId === null,
  );
  const subcategory = subcategoryId
    ? categories.find((category) => category.id === subcategoryId)
    : null;

  return {
    categoryId,
    categoryName: root?.name ?? null,
    subcategoryId,
    subcategoryName: subcategory?.name ?? null,
    attributes: attributeIds
      .map((id) => {
        const attribute = attributes.find((item) => item.id === id);
        return attribute ? { id: attribute.id, name: attribute.name } : null;
      })
      .filter((item): item is { id: string; name: string } => item !== null),
  };
}

const EMPTY_TAXONOMY_SUGGESTION: ResolvedTaxonomySuggestion = {
  categoryId: null,
  categoryName: null,
  subcategoryId: null,
  subcategoryName: null,
  attributes: [],
};

export function resolveTaxonomySuggestion(
  raw: z.infer<typeof taxonomySuggestionSchema>,
  categories: EffectiveCategoryTreeRow[],
  attributes: EffectiveAttributeForCategoryRow[],
): ResolvedTaxonomySuggestion {
  const root = findCategoryBySlug(categories, raw.categorySlug, null);
  if (!root) {
    return EMPTY_TAXONOMY_SUGGESTION;
  }

  const subcategory = findCategoryBySlug(
    categories,
    raw.subcategorySlug,
    root.id,
  );
  const leafCategoryId = subcategory?.id ?? root.id;
  const attributeIds = resolveAttributeIdsFromSlugs(
    raw.attributeSlugs,
    attributes,
    leafCategoryId,
  );

  const resolution = EstablishmentClassificationService.resolve(
    categories,
    attributes,
    {
      categoryId: root.id,
      subcategoryId: subcategory?.id ?? null,
      attributeIds,
    },
  );

  if (resolution.valid) {
    return buildResolvedTaxonomySuggestion(
      categories,
      attributes,
      root.id,
      subcategory?.id ?? null,
      resolution.attributeIds,
    );
  }

  if (resolution.reason === ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON) {
    const withoutAttributes = EstablishmentClassificationService.resolve(
      categories,
      attributes,
      {
        categoryId: root.id,
        subcategoryId: subcategory?.id ?? null,
        attributeIds: [],
      },
    );

    if (withoutAttributes.valid) {
      return buildResolvedTaxonomySuggestion(
        categories,
        attributes,
        root.id,
        subcategory?.id ?? null,
        [],
      );
    }
  }

  if (
    resolution.reason === ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON &&
    !subcategory
  ) {
    return buildResolvedTaxonomySuggestion(
      categories,
      attributes,
      root.id,
      null,
      [],
    );
  }

  if (resolution.reason === ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON) {
    return EMPTY_TAXONOMY_SUGGESTION;
  }

  return buildResolvedTaxonomySuggestion(
    categories,
    attributes,
    root.id,
    subcategory?.id ?? null,
    [],
  );
}
