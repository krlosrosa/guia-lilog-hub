import type { ExtractionTemplateDefinition } from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';

export type ExtractionTemplateStatus =
  | 'PROPOSED'
  | 'ACTIVE'
  | 'SUPERSEDED'
  | 'REJECTED';

export type ExtractionTemplateRecord = {
  id: string;
  cinemaId: string;
  host: string;
  version: number;
  status: ExtractionTemplateStatus;
  definition: ExtractionTemplateDefinition;
  inducedFromRunId: string | null;
  selfCheckScore: number;
  successCount: number;
  failureCount: number;
  lastUsedAt: Date | null;
  proposedAt: Date | null;
  approvedAt: Date | null;
  approvedByUserId: string | null;
  rejectedAt: Date | null;
  rejectedByUserId: string | null;
  proposedFilmsCount: number | null;
  proposedSessionsCount: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProposedTemplateSummary = {
  templateId: string;
  version: number;
  selfCheckScore: number;
  filmsCount: number;
  sessionsCount: number;
};

export type CreateExtractionTemplateInput = {
  cinemaId: string;
  host: string;
  definition: unknown;
  inducedFromRunId?: string | null;
  selfCheckScore: number;
  proposedFilmsCount?: number;
  proposedSessionsCount?: number;
};

export abstract class ExtractionTemplateRepository {
  abstract findActiveByCinemaId(
    cinemaId: string,
  ): Promise<ExtractionTemplateRecord | null>;

  abstract findActiveByCinemaIdForCity(
    cinemaId: string,
    cityId: string,
  ): Promise<ExtractionTemplateRecord | null>;

  abstract findProposedByCinemaId(
    cinemaId: string,
  ): Promise<ExtractionTemplateRecord | null>;

  abstract findProposedByCinemaIdForCity(
    cinemaId: string,
    cityId: string,
  ): Promise<ExtractionTemplateRecord | null>;

  abstract findProposedByInducedRunId(
    runId: string,
  ): Promise<ExtractionTemplateRecord | null>;

  abstract createProposedVersion(
    input: CreateExtractionTemplateInput,
  ): Promise<ExtractionTemplateRecord>;

  abstract activateProposed(
    cinemaId: string,
    templateId: string,
    approvedByUserId: string,
  ): Promise<ExtractionTemplateRecord | null>;

  abstract rejectProposed(
    cinemaId: string,
    templateId: string,
    rejectedByUserId: string,
  ): Promise<void>;

  abstract createActiveVersion(
    input: CreateExtractionTemplateInput,
  ): Promise<ExtractionTemplateRecord>;

  abstract rejectActive(cinemaId: string): Promise<void>;

  abstract recordSuccess(cinemaId: string, version: number): Promise<void>;

  abstract recordFailure(cinemaId: string, version: number): Promise<void>;
}
