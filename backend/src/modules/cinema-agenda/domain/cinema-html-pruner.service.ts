const REMOVABLE_ELEMENTS = [
  'script',
  'style',
  'nav',
  'footer',
  'svg',
  'iframe',
  'form',
] as const;

const REMOVABLE_ELEMENT_PATTERNS = REMOVABLE_ELEMENTS.map(
  (tag) => new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi'),
);

export type CinemaHtmlPruneOptions = {
  weekStart?: string;
};

function removeNonContentElements(html: string): string {
  return REMOVABLE_ELEMENT_PATTERNS.reduce(
    (pruned, pattern) => pruned.replace(pattern, ''),
    html,
  );
}

function wrapExtractedFragment(fragment: string): string {
  return `<!DOCTYPE html><html><body>${fragment}</body></html>`;
}

export class CinemaHtmlPrunerService {
  /**
   * Site-specific focusing lives in the site adapters: pruning only drops
   * elements that never carry programming, so the LLM layer always receives
   * whatever content the page had.
   */
  pruneForExtraction(html: string, _options?: CinemaHtmlPruneOptions): string {
    return wrapExtractedFragment(removeNonContentElements(html));
  }
}
