import {
  onboardingQuestionSchema,
  type InterviewPolicy,
  type OnboardingAnswer,
  type OnboardingQuestion,
} from '~/modules/marketing/domain/marketing.types';

const KNOWN_CONTEXT_SLOTS = new Set([
  'cidade',
  'city',
  'marca',
  'brand',
  'paleta',
  'palette',
  'brandname',
  'brand_name',
]);

export function getAnsweredSlots(answers: OnboardingAnswer[]): Set<string> {
  return new Set(answers.map((answer) => answer.slot));
}

export function areRequiredSlotsFilled(
  policy: InterviewPolicy,
  answers: OnboardingAnswer[],
): boolean {
  const answered = getAnsweredSlots(answers);
  return policy.requiredSlots.every((slot) => answered.has(slot));
}

export function hasReachedMaxQuestions(
  policy: InterviewPolicy,
  answers: OnboardingAnswer[],
): boolean {
  return answers.length >= policy.maxQuestions;
}

export function shouldEndInterview(
  policy: InterviewPolicy,
  answers: OnboardingAnswer[],
): boolean {
  return (
    areRequiredSlotsFilled(policy, answers) ||
    hasReachedMaxQuestions(policy, answers)
  );
}

export function isKnownContextSlot(slot: string): boolean {
  return KNOWN_CONTEXT_SLOTS.has(slot.toLowerCase());
}

export function isValidOnboardingQuestion(
  question: OnboardingQuestion,
  policy: InterviewPolicy,
  answers: OnboardingAnswer[],
): boolean {
  const parsed = onboardingQuestionSchema.safeParse(question);
  if (!parsed.success) {
    return false;
  }

  const answered = getAnsweredSlots(answers);

  if (isKnownContextSlot(question.slot)) {
    return false;
  }

  if (answered.has(question.slot)) {
    return false;
  }

  if (!policy.requiredSlots.includes(question.slot) && answers.length === 0) {
    return true;
  }

  return true;
}

export function truncateAnswersFromSlot(
  answers: OnboardingAnswer[],
  slot: string,
): OnboardingAnswer[] {
  const index = answers.findIndex((answer) => answer.slot === slot);
  if (index === -1) {
    return answers;
  }
  return answers.slice(0, index);
}
