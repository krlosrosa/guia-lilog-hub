import { Injectable } from '@nestjs/common';
import * as cheerio from 'cheerio';

import type {
  CinemaFilmExtraction,
  CinemaSessionExtraction,
  ExtractedProgramming,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import type { ExtractionContext } from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';
import { SiteProgrammingAdapter } from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-programming-adapter.port';

export const CINE_ARAUJO_HOST = 'cinearaujo.com.br';

const PROGRAMMING_SIGNAL_PATTERNS = [
  /horarios-container/i,
  /box-prog-hor/i,
  /ticket-horario/i,
  /class="sala-filme/i,
  /\bcomprar\b[\s\S]{0,40}\d{1,2}:\d{2}/i,
] as const;

const MAIN_CONTENT_PATTERN =
  /<main[^>]*\bid=["']conteudo-principal["'][^>]*>([\s\S]*?)<\/main>/i;

const PROGRAMMING_DAY_PANEL_PATTERN =
  /<div id="programacao-dia-\d+"[^>]*class="[^"]*content-programacao[^"]*"[^>]*>[\s\S]*?(?=<div id="programacao-dia-\d+"|$)/gi;

const PRIMARY_PROGRAMMING_COLUMN_PATTERN =
  /<div class="col-12 col-xl-9[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<div class="col-12 col-xl-3/i;

const PANEL_DATE_PATTERN = /aria-labelledby="btn-dia-(\d{8})"/;

const FILM_BLOCK_SELECTOR = '.filme';
const FILM_TITLE_SELECTOR = 'h1, h2, h3, h4';
const POSTER_IMAGE_SELECTOR = 'img.poster';
const SESSION_GROUP_SELECTOR = '.box-prog-hor';
const SHOWTIME_CONTAINER_SELECTOR = '.horarios-container';
const TICKET_LINK_SELECTOR = 'a.ticket-horario';
const ROOM_SELECTOR = '.sala-filme';

const TIME_TOKEN_PATTERN = /\b\d{1,2}[:h]\d{2}\b/g;
const FULL_PRICE_PATTERN = /inteira[^\d]{0,20}(R\$\s*[\d.,]+)/i;
const HALF_PRICE_PATTERN = /meia[^\d]{0,20}(R\$\s*[\d.,]+)/i;
const FORMAT_TOKEN_PATTERNS = [
  /\bIMAX\b/i,
  /\b4DX\b/i,
  /\b3D\b/i,
  /\b2D\b/i,
  /\bDUBLADO\b/i,
  /\bLEGENDADO\b/i,
] as const;

type SessionPrices = {
  full: string | null;
  half: string | null;
};

function removeProgrammingNoise(html: string): string {
  return html
    .replace(/<div class="banner-destaque[\s\S]*?<\/div>\s*/gi, '')
    .replace(/<div class="col-12 col-xl-3[\s\S]*?<\/div>\s*(?=<\/div>\s*<\/div>|$)/gi, '');
}

function splitDayPanels(html: string): string[] {
  return [...html.matchAll(PROGRAMMING_DAY_PANEL_PATTERN)].map(
    (match) => match[0]?.trim() ?? '',
  );
}

function collectDayPanels(html: string): string[] {
  const mainContent = html.match(MAIN_CONTENT_PATTERN)?.[1] ?? html;
  const withoutNoise = removeProgrammingNoise(mainContent);
  const primaryColumn =
    withoutNoise.match(PRIMARY_PROGRAMMING_COLUMN_PATTERN)?.[1] ?? null;

  const scopedPanels = primaryColumn ? splitDayPanels(primaryColumn) : [];
  return scopedPanels.length > 0 ? scopedPanels : splitDayPanels(withoutNoise);
}

export function parseProgrammingPanelDate(panelHtml: string): string | null {
  const raw = panelHtml.match(PANEL_DATE_PATTERN)?.[1];
  if (!raw) {
    return null;
  }

  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

function toAbsoluteUrl(
  rawUrl: string | undefined,
  sourceUrl: string,
): string | null {
  if (!rawUrl) {
    return null;
  }

  try {
    return new URL(rawUrl, sourceUrl).href;
  } catch {
    return null;
  }
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function readPrices(groupText: string): SessionPrices {
  return {
    full: groupText.match(FULL_PRICE_PATTERN)?.[1]?.trim() ?? null,
    half: groupText.match(HALF_PRICE_PATTERN)?.[1]?.trim() ?? null,
  };
}

function readFormat(groupText: string): string | null {
  const tokens = FORMAT_TOKEN_PATTERNS.map(
    (pattern) => groupText.match(pattern)?.[0],
  ).filter((token): token is string => Boolean(token));

  return tokens.length > 0 ? tokens.join(' ').toUpperCase() : null;
}

function readShowtimes(groupHtml: string): string[] {
  const $ = cheerio.load(groupHtml, null, false);
  const container = $(SHOWTIME_CONTAINER_SELECTOR);
  const text = container.length > 0 ? container.text() : $.root().text();

  return [...new Set(text.match(TIME_TOKEN_PATTERN) ?? [])];
}

function parseSessionGroup(
  groupHtml: string,
  sessionDate: string,
): CinemaSessionExtraction[] {
  const $ = cheerio.load(groupHtml, null, false);
  const groupText = collapseWhitespace($.root().text());
  const room = collapseWhitespace($(ROOM_SELECTOR).first().text());
  const prices = readPrices(groupText);
  const format = readFormat(groupText);

  return readShowtimes(groupHtml).map((startTime) => ({
    date: sessionDate,
    startTime,
    room: room.length > 0 ? room : null,
    format,
    priceFullCents: prices.full,
    priceHalfCents: prices.half,
  }));
}

function readFilmTitle($: cheerio.CheerioAPI): string {
  const heading = collapseWhitespace($(FILM_TITLE_SELECTOR).first().text());
  if (heading.length > 0) {
    return heading;
  }

  return collapseWhitespace($(POSTER_IMAGE_SELECTOR).first().attr('alt') ?? '');
}

function parseFilmBlock(
  blockHtml: string,
  sessionDate: string,
  sourceUrl: string,
): CinemaFilmExtraction | null {
  const $ = cheerio.load(blockHtml, null, false);
  const title = readFilmTitle($);

  if (title.length === 0) {
    return null;
  }

  const groups = $(SESSION_GROUP_SELECTOR)
    .toArray()
    .map((element) => $.html(element));
  const sessionGroups = groups.length > 0 ? groups : [blockHtml];

  return {
    title,
    synopsis: null,
    durationMinutes: null,
    ageRating: null,
    ticketUrl: toAbsoluteUrl(
      $(TICKET_LINK_SELECTOR).first().attr('href'),
      sourceUrl,
    ),
    posterUrl: toAbsoluteUrl(
      $(POSTER_IMAGE_SELECTOR).first().attr('src'),
      sourceUrl,
    ),
    sessions: sessionGroups.flatMap((groupHtml) =>
      parseSessionGroup(groupHtml, sessionDate),
    ),
  };
}

function parsePanelFilms(
  panelHtml: string,
  sessionDate: string,
  sourceUrl: string,
): CinemaFilmExtraction[] {
  const $ = cheerio.load(panelHtml, null, false);

  return $(FILM_BLOCK_SELECTOR)
    .toArray()
    .map((element) => parseFilmBlock($.html(element), sessionDate, sourceUrl))
    .filter((film): film is CinemaFilmExtraction => film !== null);
}

@Injectable()
export class CineAraujoProgrammingAdapter extends SiteProgrammingAdapter {
  readonly host = CINE_ARAUJO_HOST;

  constructor(private readonly normalizer: ProgrammingNormalizerService) {
    super();
  }

  hasProgrammingSignals(html: string): boolean {
    return PROGRAMMING_SIGNAL_PATTERNS.some((pattern) => pattern.test(html));
  }

  extract(context: ExtractionContext): ExtractedProgramming {
    const films: CinemaFilmExtraction[] = [];

    for (const panelHtml of collectDayPanels(context.html)) {
      const sessionDate = parseProgrammingPanelDate(panelHtml);
      if (!sessionDate) {
        continue;
      }

      films.push(...parsePanelFilms(panelHtml, sessionDate, context.sourceUrl));
    }

    return this.normalizer.normalize({ films }, context.weekStart);
  }
}
