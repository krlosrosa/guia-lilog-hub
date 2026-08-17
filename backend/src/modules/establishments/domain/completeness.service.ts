export type EstablishmentSection =
  | 'identity'
  | 'media'
  | 'profile'
  | 'hours-contact';

export interface CompletenessInput {
  name: string;
  categoryId: string | null;
  cep: string | null;
  street: string | null;
  number: string | null;
  neighborhood: string | null;
  phone: string | null;
}

export interface CompletenessResult {
  isComplete: boolean;
  missingSections: EstablishmentSection[];
  resumeGroupHint: 'profile' | 'hours-contact' | null;
}

function hasFilledText(value: string | null | undefined): boolean {
  return value !== null && value !== undefined && value.trim().length > 0;
}

function hasCompleteAddress(input: CompletenessInput): boolean {
  return (
    hasFilledText(input.cep) &&
    hasFilledText(input.street) &&
    hasFilledText(input.number) &&
    hasFilledText(input.neighborhood)
  );
}

export class CompletenessService {
  static isComplete(input: CompletenessInput): boolean {
    return (
      hasFilledText(input.name) &&
      hasFilledText(input.categoryId) &&
      hasCompleteAddress(input) &&
      hasFilledText(input.phone)
    );
  }

  static missingSections(input: CompletenessInput): EstablishmentSection[] {
    const missing: EstablishmentSection[] = [];

    if (!hasFilledText(input.name)) {
      missing.push('identity');
    }

    if (!hasFilledText(input.categoryId) || !hasCompleteAddress(input)) {
      missing.push('profile');
    }

    if (!hasFilledText(input.phone)) {
      missing.push('hours-contact');
    }

    return missing;
  }

  static resumeGroupHint(
    input: CompletenessInput,
  ): 'profile' | 'hours-contact' | null {
    if (CompletenessService.isComplete(input)) {
      return null;
    }

    if (
      !hasFilledText(input.categoryId) ||
      !hasCompleteAddress(input)
    ) {
      return 'profile';
    }

    if (!hasFilledText(input.phone)) {
      return 'hours-contact';
    }

    return null;
  }

  static evaluate(input: CompletenessInput): CompletenessResult {
    return {
      isComplete: CompletenessService.isComplete(input),
      missingSections: CompletenessService.missingSections(input),
      resumeGroupHint: CompletenessService.resumeGroupHint(input),
    };
  }
}
