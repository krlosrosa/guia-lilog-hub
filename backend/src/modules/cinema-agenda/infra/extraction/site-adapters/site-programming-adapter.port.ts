import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import type { ExtractionContext } from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';

export function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, '');
}

export abstract class SiteProgrammingAdapter {
  abstract readonly host: string;

  matches(host: string): boolean {
    const candidate = normalizeHost(host);
    const registered = normalizeHost(this.host);

    if (candidate.length === 0 || registered.length === 0) {
      return false;
    }

    return candidate === registered || candidate.endsWith(`.${registered}`);
  }

  abstract hasProgrammingSignals(html: string): boolean;

  abstract extract(
    context: ExtractionContext,
  ): ExtractedProgramming | Promise<ExtractedProgramming>;
}
