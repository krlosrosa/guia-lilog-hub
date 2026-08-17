import type {
  ExtractionTemplateRecord,
  ProposedTemplateSummary,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';

export function toProposedTemplateSummary(
  template: ExtractionTemplateRecord,
): ProposedTemplateSummary {
  return {
    templateId: template.id,
    version: template.version,
    selfCheckScore: template.selfCheckScore,
    filmsCount: template.proposedFilmsCount ?? 0,
    sessionsCount: template.proposedSessionsCount ?? 0,
  };
}
