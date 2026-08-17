import type { CheerioAPI } from 'cheerio';
import type { Element } from 'domhandler';

import { tagParent } from '~/modules/cinema-agenda/domain/extraction/dom-value-locator';
import { MAX_TEMPLATE_SELECTOR_LENGTH } from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';

const HASH_LIKE_CLASS = /^[a-z0-9_-]{8,}$/i;

function escapeCssIdentifier(value: string): string {
  return value.replace(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
}

function isStableClass(className: string): boolean {
  if (!className.trim()) {
    return false;
  }

  if (className.length > 64) {
    return false;
  }

  if (/^\d/.test(className)) {
    return false;
  }

  if (HASH_LIKE_CLASS.test(className) && /\d/.test(className)) {
    return false;
  }

  return true;
}

function pickElementSelector($: CheerioAPI, element: Element): string {
  for (const [attrName] of Object.entries(element.attribs ?? {})) {
    if (!attrName.startsWith('data-')) {
      continue;
    }

    const value = element.attribs[attrName];
    if (!value?.trim()) {
      continue;
    }

    return `[${attrName}="${escapeCssIdentifier(value.trim())}"]`;
  }

  const classes = (element.attribs.class ?? '')
    .split(/\s+/)
    .map((value: string) => value.trim())
    .filter(isStableClass);

  if (classes.length > 0) {
    return classes.map((className: string) => `.${escapeCssIdentifier(className)}`).join('');
  }

  return element.tagName.toLowerCase();
}

function buildPathSegment($: CheerioAPI, element: Element, stopBefore: Element | null): string {
  const segments: string[] = [];
  let current: Element | null = element;

  while (current && current !== stopBefore) {
    segments.unshift(pickElementSelector($, current));
    current = tagParent(current);
  }

  return segments.join(' > ');
}

export function buildRelativeSelector(
  $: CheerioAPI,
  scope: Element,
  target: Element,
): string | null {
  if (scope === target) {
    return ':scope';
  }

  const selector = buildPathSegment($, target, scope);
  if (!selector || selector.length > MAX_TEMPLATE_SELECTOR_LENGTH) {
    return null;
  }

  return selector;
}

export function buildContainerSelector(
  $: CheerioAPI,
  containers: Element[],
): string | null {
  if (containers.length === 0) {
    return null;
  }

  const selectors = containers.map((container) => pickElementSelector($, container));
  const unique = [...new Set(selectors)];

  if (unique.length !== 1) {
    return null;
  }

  const selector = unique[0]!;
  if (selector.length > MAX_TEMPLATE_SELECTOR_LENGTH) {
    return null;
  }

  const matches = $(selector).length;
  if (matches < containers.length) {
    return null;
  }

  return selector;
}

export function inferTransformForField(
  field:
    | 'title'
    | 'synopsis'
    | 'durationMinutes'
    | 'ageRating'
    | 'ticketUrl'
    | 'posterUrl'
    | 'sessionDate'
    | 'startTime'
    | 'room'
    | 'format'
    | 'priceFullCents'
    | 'priceHalfCents',
): 'trim' | 'int' | 'time' | 'date' | 'price' | 'absoluteUrl' | undefined {
  switch (field) {
    case 'durationMinutes':
      return 'int';
    case 'startTime':
      return 'time';
    case 'sessionDate':
      return 'date';
    case 'priceFullCents':
    case 'priceHalfCents':
      return 'price';
    case 'ticketUrl':
    case 'posterUrl':
      return 'absoluteUrl';
    case 'title':
    case 'synopsis':
    case 'room':
    case 'format':
    case 'ageRating':
      return 'trim';
    default:
      return undefined;
  }
}
