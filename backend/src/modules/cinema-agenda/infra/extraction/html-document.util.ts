import * as cheerio from 'cheerio';

export type HtmlDocument = cheerio.CheerioAPI;

export function loadHtmlDocument(html: string): HtmlDocument {
  return cheerio.load(html);
}

export function readScriptPayloads(
  document: HtmlDocument,
  selector: string,
): string[] {
  const payloads: string[] = [];

  document(selector).each((_index, element) => {
    const raw = document(element).text().trim();
    if (raw.length > 0) {
      payloads.push(raw);
    }
  });

  return payloads;
}

// A single broken block must never take the whole layer down, so failure is a
// value here instead of an exception.
export function parseJsonPayload(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
