import { load } from 'cheerio';

import type {
  CinemaExtractionOutput,
  ExtractedFilm,
  ExtractedProgramming,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { normalizeExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { isSessionWithinWeek } from '~/modules/cinema-agenda/domain/cinema-week.util';
import type { ExtractionContext } from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import { SiteProgrammingAdapter } from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-programming-adapter.port';

const CINEARAUJO_HOST_SUFFIX = 'cinearaujo.com.br';

const PROGRAMMING_SIGNAL_PATTERNS = [
  /horarios-container/i,
  /box-prog-hor/i,
  /ticket-horario/i,
  /class="sala-filme/i,
  /\bcomprar\b[\s\S]{0,40}\d{1,2}:\d{2}/i,
  /content-programacao/i,
  /programacao-dia-/i,
] as const;

const PANEL_DATE_PATTERN = /btn-dia-(\d{8})/;

const TIME_PATTERN = /\b(\d{1,2}:\d{2})\b/g;

const POSTER_IMG_SELECTOR = 'img.poster[alt]';

function hostMatchesCinearaujo(host: string): boolean {
  const normalized = host.toLowerCase().replace(/^www\./, '');
  return (
    normalized === CINEARAUJO_HOST_SUFFIX ||
    normalized.endsWith(`.${CINEARAUJO_HOST_SUFFIX}`)
  );
}

export function parseProgrammingPanelDate(panelHtml: string): string | null {
  const match = panelHtml.match(PANEL_DATE_PATTERN);
  if (!match?.[1]) {
    return null;
  }

  const raw = match[1];
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

function readPosterCatalog(
  html: string,
  sourceUrl: string,
): Map<string, string> {
  const catalog = new Map<string, string>();
  const $ = load(html);

  $(POSTER_IMG_SELECTOR).each((_index, element) => {
    const title = $(element).attr('alt')?.trim();
    const rawUrl = $(element).attr('src')?.trim();

    if (!title || !rawUrl) {
      return;
    }

    try {
      const posterUrl = new URL(rawUrl, sourceUrl).href;
      const key = title
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '');

      if (key && !catalog.has(key)) {
        catalog.set(key, posterUrl);
      }
    } catch {
      // Ignore malformed poster URLs.
    }
  });

  return catalog;
}

function resolvePosterUrl(
  catalog: Map<string, string>,
  title: string,
): string | null {
  const key = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
  return catalog.get(key) ?? null;
}

function extractSessionTimes(containerHtml: string): string[] {
  const times = new Set<string>();

  for (const match of containerHtml.matchAll(TIME_PATTERN)) {
    const time = match[1];
    if (time) {
      times.add(time);
    }
  }

  return [...times];
}

function emptyFilm(title: string, posterUrl: string | null): ExtractedFilm {
  return {
    title,
    synopsis: null,
    durationMinutes: null,
    ageRating: null,
    ticketUrl: null,
    posterUrl,
    sessions: [],
  };
}

export class CinearaujoSiteAdapter extends SiteProgrammingAdapter {
  readonly host = CINEARAUJO_HOST_SUFFIX;

  matches(host: string): boolean {
    return hostMatchesCinearaujo(host);
  }

  hasProgrammingSignals(html: string): boolean {
    return PROGRAMMING_SIGNAL_PATTERNS.some((pattern) => pattern.test(html));
  }

  async extract(context: ExtractionContext): Promise<ExtractedProgramming> {
    const posterCatalog = readPosterCatalog(context.html, context.sourceUrl);
    const raw = this.extractRaw(context.html, context.weekStart, posterCatalog);
    return normalizeExtractedProgramming(raw);
  }

  private extractRaw(
    html: string,
    weekStart: string,
    posterCatalog: Map<string, string>,
  ): CinemaExtractionOutput {
    const $ = load(html);
    const filmsByTitle = new Map<string, ExtractedFilm>();

    $('[id^="programacao-dia-"], .content-programacao').each((_index, panel) => {
      const panelHtml = $.html(panel);
      const panelDate = parseProgrammingPanelDate(panelHtml);

      if (panelDate && !isSessionWithinWeek(panelDate, weekStart)) {
        return;
      }

      const sessionDate = panelDate ?? weekStart;

      $(panel)
        .find('.filme, .sala-filme')
        .each((_filmIndex, filmElement) => {
          const title =
            $(filmElement).find('h2, h3, h4').first().text().trim() ||
            $(filmElement).find('.titulo-filme, .nome-filme').first().text().trim();

          if (!title) {
            return;
          }

          const posterUrl = resolvePosterUrl(posterCatalog, title);
          const existing =
            filmsByTitle.get(title.toLowerCase()) ??
            emptyFilm(title, posterUrl);

          const horariosHtml =
            $(filmElement).find('.horarios-container, .box-prog-hor').html() ??
            '';

          for (const startTime of extractSessionTimes(horariosHtml)) {
            existing.sessions.push({
              date: sessionDate,
              startTime,
              room: null,
              format: null,
              priceFullCents: null,
              priceHalfCents: null,
            });
          }

          if (!existing.posterUrl && posterUrl) {
            existing.posterUrl = posterUrl;
          }

          filmsByTitle.set(title.toLowerCase(), existing);
        });
    });

    return { films: [...filmsByTitle.values()] };
  }
}
