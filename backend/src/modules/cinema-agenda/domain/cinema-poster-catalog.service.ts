const GENERIC_IMG_TAG_PATTERN = /<img\b[^>]*>/gi;

function normalizeTitleToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function readAttribute(tag: string, attribute: string): string | null {
  const match = tag.match(
    new RegExp(`\\b${attribute}=["']([^"']+)["']`, 'i'),
  );
  return match?.[1]?.trim() ?? null;
}

function resolvePosterUrl(rawUrl: string, sourceUrl: string): string | null {
  try {
    return new URL(rawUrl, sourceUrl).href;
  } catch {
    return null;
  }
}

export class CinemaPosterCatalogService {
  extractFromHtml(html: string, sourceUrl: string): Map<string, string> {
    const catalog = new Map<string, string>();

    for (const match of html.matchAll(GENERIC_IMG_TAG_PATTERN)) {
      const tag = match[0];
      const title = readAttribute(tag, 'alt');
      const rawUrl = readAttribute(tag, 'src');

      if (!title || !rawUrl) {
        continue;
      }

      const posterUrl = resolvePosterUrl(rawUrl, sourceUrl);
      const key = normalizeTitleToken(decodeHtmlEntities(title));

      if (!key || !posterUrl || catalog.has(key)) {
        continue;
      }

      catalog.set(key, posterUrl);
    }

    return catalog;
  }

  resolvePosterUrlForTitle(
    catalog: Map<string, string>,
    title: string,
  ): string | null {
    return catalog.get(normalizeTitleToken(title)) ?? null;
  }
}
