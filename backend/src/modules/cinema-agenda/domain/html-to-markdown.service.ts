import { gfm } from '@joplin/turndown-plugin-gfm';
import type TurndownService from 'turndown';

// Turndown's CJS build assigns the constructor to module.exports (no `.default`).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TurndownServiceCtor = require('turndown') as typeof TurndownService;

export const CINEMA_EXTRACTION_MAX_CHARS_DEFAULT = 120_000;

const TRUNCATION_MARKER = '\n\n[... conteúdo omitido por limite de tamanho ...]\n\n';

const REMOVED_TAG_NAMES = new Set([
  'script',
  'style',
  'nav',
  'footer',
  'noscript',
  'svg',
  'iframe',
  'form',
]);

export class HtmlToMarkdownService {
  private readonly turndown: TurndownService;

  constructor() {
    this.turndown = new TurndownServiceCtor({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
    });
    this.turndown.use(gfm);
    this.turndown.remove((node) =>
      REMOVED_TAG_NAMES.has(node.nodeName.toLowerCase()),
    );
  }

  convert(
    html: string,
    maxChars: number = CINEMA_EXTRACTION_MAX_CHARS_DEFAULT,
  ): string {
    const markdown = this.turndown.turndown(html).replace(/\n{3,}/g, '\n\n').trim();

    if (markdown.length <= maxChars) {
      return markdown;
    }

    const preservedChars = maxChars - TRUNCATION_MARKER.length;
    if (preservedChars <= 0) {
      return markdown.slice(0, maxChars);
    }

    const headLength = Math.floor(preservedChars / 2);
    const tailLength = preservedChars - headLength;
    const truncated =
      markdown.slice(0, headLength) +
      TRUNCATION_MARKER +
      markdown.slice(-tailLength);


    return truncated;
  }
}
