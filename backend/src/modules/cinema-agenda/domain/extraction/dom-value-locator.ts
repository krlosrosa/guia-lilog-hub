import { load, type Cheerio, type CheerioAPI } from 'cheerio';
import { isTag, type Element, type ParentNode } from 'domhandler';

import {
  transformTemplateDate,
  transformTemplateInt,
  transformTemplatePrice,
  transformTemplateTime,
} from '~/modules/cinema-agenda/domain/programming-normalizer.service';

export type FieldKind =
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
  | 'priceHalfCents';

export type LocatedNode = {
  element: Element;
  source: 'text' | 'attr';
  attrName?: string;
  rawText: string;
};

const ATTR_CANDIDATES = ['href', 'src', 'data-url', 'content'] as const;

export function tagParent(element: Element): Element | null {
  const parent: ParentNode | null = element.parent;
  if (parent === null || parent.type !== 'tag') {
    return null;
  }
  return parent;
}

function normalizeToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function isFilled(value: unknown): value is string | number {
  if (value === null || value === undefined) {
    return false;
  }

  if (typeof value === 'string') {
    return value.trim().length > 0;
  }

  return typeof value === 'number' && Number.isFinite(value);
}

function normalizeComparableValue(
  value: unknown,
  field: FieldKind,
  weekStart: string,
  sourceUrl: string,
): string | null {
  if (!isFilled(value)) {
    return null;
  }

  if (field === 'durationMinutes' || field === 'priceFullCents' || field === 'priceHalfCents') {
    const numeric =
      typeof value === 'number'
        ? value
        : field === 'durationMinutes'
          ? transformTemplateInt(String(value))
          : transformTemplatePrice(String(value));
    return numeric === null ? null : String(numeric);
  }

  if (field === 'startTime') {
    const normalized =
      typeof value === 'string' ? transformTemplateTime(value) : transformTemplateTime(String(value));
    return normalized;
  }

  if (field === 'sessionDate') {
    const normalized =
      typeof value === 'string'
        ? transformTemplateDate(value, weekStart)
        : transformTemplateDate(String(value), weekStart);
    return normalized;
  }

  if (field === 'ticketUrl' || field === 'posterUrl') {
    try {
      return new URL(String(value), sourceUrl).href;
    } catch {
      return String(value).trim();
    }
  }

  return normalizeToken(String(value));
}

function normalizeDomText(raw: string, field: FieldKind, weekStart: string, sourceUrl: string): string | null {
  return normalizeComparableValue(raw, field, weekStart, sourceUrl);
}

function elementCandidates(
  $: CheerioAPI,
  element: Element,
): Array<{ source: 'text' | 'attr'; attrName?: string; rawText: string }> {
  const candidates: Array<{ source: 'text' | 'attr'; attrName?: string; rawText: string }> = [];
  const text = $(element).text().replace(/\s+/g, ' ').trim();
  if (text) {
    candidates.push({ source: 'text', rawText: text });
  }

  for (const attr of ATTR_CANDIDATES) {
    const raw = $(element).attr(attr)?.trim();
    if (raw) {
      candidates.push({ source: 'attr', attrName: attr, rawText: raw });
    }
  }

  for (const [attrName, raw] of Object.entries(element.attribs ?? {})) {
    if (!attrName.startsWith('data-') || typeof raw !== 'string' || !raw.trim()) {
      continue;
    }
    candidates.push({ source: 'attr', attrName, rawText: raw.trim() });
  }

  return candidates;
}

function valuesMatch(
  domRaw: string,
  expected: unknown,
  field: FieldKind,
  weekStart: string,
  sourceUrl: string,
): boolean {
  const expectedNormalized = normalizeComparableValue(expected, field, weekStart, sourceUrl);
  if (!expectedNormalized) {
    return false;
  }

  const domNormalized = normalizeDomText(domRaw, field, weekStart, sourceUrl);
  if (!domNormalized) {
    return false;
  }

  if (field === 'title' || field === 'synopsis' || field === 'room' || field === 'format' || field === 'ageRating') {
    return normalizeToken(domNormalized) === normalizeToken(expectedNormalized);
  }

  return domNormalized === expectedNormalized;
}

export function locateValueNodes(
  $: CheerioAPI,
  expected: unknown,
  field: FieldKind,
  weekStart: string,
  sourceUrl: string,
): LocatedNode[] {
  if (!isFilled(expected)) {
    return [];
  }

  const matches: LocatedNode[] = [];

  $('*').each((_index, node) => {
    if (!isTag(node)) {
      return;
    }

    for (const candidate of elementCandidates($, node)) {
      if (valuesMatch(candidate.rawText, expected, field, weekStart, sourceUrl)) {
        matches.push({
          element: node,
          source: candidate.source,
          attrName: candidate.attrName,
          rawText: candidate.rawText,
        });
        return;
      }
    }
  });

  return matches;
}

export function lowestCommonAncestor(
  $: CheerioAPI,
  nodes: Element[],
): Element | null {
  if (nodes.length === 0) {
    return null;
  }

  if (nodes.length === 1) {
    return nodes[0] ?? null;
  }

  const ancestorPaths = nodes.map((node) => {
    const path: Element[] = [];
    let current: Element | null = node;
    while (current) {
      path.unshift(current);
      current = tagParent(current);
    }
    return path;
  });

  let lca: Element | null = null;
  const shortest = Math.min(...ancestorPaths.map((path) => path.length));

  for (let index = 0; index < shortest; index += 1) {
    const candidate = ancestorPaths[0]?.[index];
    if (!candidate) {
      break;
    }

    const allMatch = ancestorPaths.every((path) => path[index] === candidate);
    if (!allMatch) {
      break;
    }

    lca = candidate;
  }

  return lca;
}

export function isDescendantOf($: CheerioAPI, node: Element, ancestor: Element): boolean {
  let current: Element | null = node;
  while (current) {
    if (current === ancestor) {
      return true;
    }
    current = tagParent(current);
  }

  return false;
}

export function loadHtmlDocument(html: string): CheerioAPI {
  return load(html);
}

export function cheerioFrom(element: Element): Cheerio<Element> {
  return load('<root></root>')(element);
}
