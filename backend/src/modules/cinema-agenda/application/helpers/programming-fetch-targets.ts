import { load } from 'cheerio';

import { addDaysToIsoDate } from '~/modules/cinema-agenda/domain/cinema-week.util';

const ISO_DATE_SUFFIX_PATTERN = /\/(\d{4}-\d{2}-\d{2})$/;

export type ProgrammingFetchTarget = {
  url: string;
  sessionDate: string | null;
};

export function isDayScopedProgrammingVendor(sourceUrl: string): boolean {
  try {
    const { hostname, pathname } = new URL(sourceUrl);
    const normalizedHost = hostname.toLowerCase().replace(/^www\./, '');

    if (
      normalizedHost !== 'veloxtickets.com' &&
      !normalizedHost.endsWith('.veloxtickets.com')
    ) {
      return false;
    }

    return /\/local\/cinema\//i.test(pathname);
  } catch {
    return false;
  }
}

export function stripTrailingIsoDate(sourceUrl: string): string {
  return sourceUrl.replace(ISO_DATE_SUFFIX_PATTERN, '');
}

export function expandProgrammingFetchTargets(
  sourceUrl: string,
  weekStart: string,
): ProgrammingFetchTarget[] {
  if (!isDayScopedProgrammingVendor(sourceUrl)) {
    return [{ url: sourceUrl, sessionDate: null }];
  }

  const baseUrl = stripTrailingIsoDate(sourceUrl).replace(/\/+$/, '');

  return Array.from({ length: 7 }, (_, dayOffset) => {
    const sessionDate = addDaysToIsoDate(weekStart, dayOffset);
    return {
      url: `${baseUrl}/${sessionDate}`,
      sessionDate,
    };
  });
}

export function extractDayProgrammingFragment(html: string): string {
  const $ = load(html);

  for (const tag of ['script', 'style', 'nav', 'footer', 'svg', 'iframe', 'form', 'noscript']) {
    $(tag).remove();
  }

  const blocks = new Map<string, string>();

  $('a[href*="/Ingressos/Cinema/"], a[href*="/ingressos/cinema/"]').each((_, anchor) => {
    let current = $(anchor).parent();

    for (let depth = 0; depth < 12 && current.length > 0; depth += 1) {
      const title = current.find('h1, h2, h3, h4, h5, h6').first().text().trim();
      const ticketCount = current.find(
        'a[href*="/Ingressos/Cinema/"], a[href*="/ingressos/cinema/"]',
      ).length;

      if (title.length > 0 && ticketCount > 0) {
        blocks.set(title, $.html(current) ?? '');
        break;
      }

      current = current.parent();
    }
  });

  if (blocks.size === 0) {
    return $('body').html() ?? html;
  }

  return [...blocks.values()].join('\n');
}

export function mergeProgrammingHtmlParts(
  parts: ReadonlyArray<{ sessionDate: string | null; html: string }>,
): string {
  if (parts.length === 1 && !parts[0]?.sessionDate) {
    return parts[0]?.html ?? '';
  }

  return parts
    .map(({ sessionDate, html }) => {
      const fragment = sessionDate ? extractDayProgrammingFragment(html) : html;

      if (!sessionDate) {
        return fragment;
      }

      return `<section data-cinema-programming-date="${sessionDate}"><h2>Data da programação: ${sessionDate}</h2>${fragment}</section>`;
    })
    .join('\n');
}
