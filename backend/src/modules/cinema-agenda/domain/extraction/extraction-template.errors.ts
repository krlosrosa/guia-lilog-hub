export const TEMPLATE_DEFINITION_INVALID_REASON =
  'TEMPLATE_DEFINITION_INVALID' as const;
export const TEMPLATE_RESOURCE_LIMIT_REASON =
  'TEMPLATE_RESOURCE_LIMIT' as const;

export type TemplateErrorReason =
  | typeof TEMPLATE_DEFINITION_INVALID_REASON
  | typeof TEMPLATE_RESOURCE_LIMIT_REASON;

export class TemplateDefinitionInvalidError extends Error {
  constructor(
    readonly reason: typeof TEMPLATE_DEFINITION_INVALID_REASON,
    options?: { cause?: unknown },
  ) {
    super('Extraction template definition is invalid', options);
    this.name = 'TemplateDefinitionInvalidError';
  }
}

export class TemplateResourceLimitError extends Error {
  constructor(
    readonly reason: typeof TEMPLATE_RESOURCE_LIMIT_REASON,
    readonly limit: string,
    options?: { cause?: unknown },
  ) {
    super(`Extraction template exceeded resource limit: ${limit}`, options);
    this.name = 'TemplateResourceLimitError';
  }
}
