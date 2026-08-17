import { randomUUID } from 'node:crypto';

import {
  ExtractionTemplateRepository,
  type CreateExtractionTemplateInput,
  type ExtractionTemplateRecord,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { parseExtractionTemplateDefinition } from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';

export class InMemoryExtractionTemplateRepository extends ExtractionTemplateRepository {
  private readonly records = new Map<string, ExtractionTemplateRecord>();

  constructor(initial?: ExtractionTemplateRecord | ExtractionTemplateRecord[]) {
    super();
    const records = initial
      ? Array.isArray(initial)
        ? initial
        : [initial]
      : [];

    for (const record of records) {
      this.records.set(record.id, { ...record });
    }
  }

  getAll(): ExtractionTemplateRecord[] {
    return [...this.records.values()];
  }

  async findActiveByCinemaId(
    cinemaId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    return (
      [...this.records.values()].find(
        (record) => record.cinemaId === cinemaId && record.status === 'ACTIVE',
      ) ?? null
    );
  }

  async findActiveByCinemaIdForCity(
    cinemaId: string,
    _cityId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    return this.findActiveByCinemaId(cinemaId);
  }

  async findProposedByCinemaId(
    cinemaId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    return (
      [...this.records.values()].find(
        (record) => record.cinemaId === cinemaId && record.status === 'PROPOSED',
      ) ?? null
    );
  }

  async findProposedByCinemaIdForCity(
    cinemaId: string,
    _cityId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    return this.findProposedByCinemaId(cinemaId);
  }

  async findProposedByInducedRunId(
    runId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    return (
      [...this.records.values()].find(
        (record) =>
          record.inducedFromRunId === runId && record.status === 'PROPOSED',
      ) ?? null
    );
  }

  async createProposedVersion(
    input: CreateExtractionTemplateInput,
  ): Promise<ExtractionTemplateRecord> {
    const definition = parseExtractionTemplateDefinition(input.definition);
    const now = new Date();

    for (const record of this.records.values()) {
      if (record.cinemaId === input.cinemaId && record.status === 'PROPOSED') {
        record.status = 'SUPERSEDED';
        record.updatedAt = now;
      }
    }

    const created = this.buildRecord({
      cinemaId: input.cinemaId,
      host: input.host,
      version: this.nextVersion(input.cinemaId),
      status: 'PROPOSED',
      definition,
      inducedFromRunId: input.inducedFromRunId ?? null,
      selfCheckScore: input.selfCheckScore,
      proposedAt: now,
      proposedFilmsCount: input.proposedFilmsCount ?? null,
      proposedSessionsCount: input.proposedSessionsCount ?? null,
    });

    this.records.set(created.id, created);
    return created;
  }

  async activateProposed(
    cinemaId: string,
    templateId: string,
    approvedByUserId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    const candidate = this.records.get(templateId);
    if (
      !candidate ||
      candidate.cinemaId !== cinemaId ||
      candidate.status !== 'PROPOSED'
    ) {
      return null;
    }

    const now = new Date();

    for (const record of this.records.values()) {
      if (record.cinemaId === cinemaId && record.status === 'ACTIVE') {
        record.status = 'SUPERSEDED';
        record.updatedAt = now;
      }
    }

    candidate.status = 'ACTIVE';
    candidate.approvedAt = now;
    candidate.approvedByUserId = approvedByUserId;
    candidate.updatedAt = now;

    return { ...candidate };
  }

  async rejectProposed(
    cinemaId: string,
    templateId: string,
    rejectedByUserId: string,
  ): Promise<void> {
    const candidate = this.records.get(templateId);
    if (
      !candidate ||
      candidate.cinemaId !== cinemaId ||
      candidate.status !== 'PROPOSED'
    ) {
      return;
    }

    const now = new Date();
    candidate.status = 'REJECTED';
    candidate.rejectedAt = now;
    candidate.rejectedByUserId = rejectedByUserId;
    candidate.updatedAt = now;
  }

  async createActiveVersion(
    input: CreateExtractionTemplateInput,
  ): Promise<ExtractionTemplateRecord> {
    const definition = parseExtractionTemplateDefinition(input.definition);
    const now = new Date();

    for (const record of this.records.values()) {
      if (record.cinemaId === input.cinemaId && record.status === 'ACTIVE') {
        record.status = 'SUPERSEDED';
        record.updatedAt = now;
      }
    }

    const created = this.buildRecord({
      cinemaId: input.cinemaId,
      host: input.host,
      version: this.nextVersion(input.cinemaId),
      status: 'ACTIVE',
      definition,
      inducedFromRunId: input.inducedFromRunId ?? null,
      selfCheckScore: input.selfCheckScore,
    });

    this.records.set(created.id, created);
    return created;
  }

  async rejectActive(cinemaId: string): Promise<void> {
    for (const record of this.records.values()) {
      if (record.cinemaId === cinemaId && record.status === 'ACTIVE') {
        record.status = 'REJECTED';
      }
    }
  }

  async recordSuccess(_cinemaId: string, _version: number): Promise<void> {}

  async recordFailure(_cinemaId: string, _version: number): Promise<void> {}

  private nextVersion(cinemaId: string): number {
    const current = [...this.records.values()]
      .filter((record) => record.cinemaId === cinemaId)
      .sort((left, right) => right.version - left.version)[0];

    return (current?.version ?? 0) + 1;
  }

  private buildRecord(
    input: Pick<
      ExtractionTemplateRecord,
      | 'cinemaId'
      | 'host'
      | 'version'
      | 'status'
      | 'definition'
      | 'inducedFromRunId'
      | 'selfCheckScore'
    > &
      Partial<
        Pick<
          ExtractionTemplateRecord,
          | 'proposedAt'
          | 'proposedFilmsCount'
          | 'proposedSessionsCount'
          | 'approvedAt'
          | 'approvedByUserId'
        >
      >,
  ): ExtractionTemplateRecord {
    const now = new Date();

    return {
      id: randomUUID(),
      cinemaId: input.cinemaId,
      host: input.host,
      version: input.version,
      status: input.status,
      definition: input.definition,
      inducedFromRunId: input.inducedFromRunId,
      selfCheckScore: input.selfCheckScore,
      successCount: 0,
      failureCount: 0,
      lastUsedAt: null,
      proposedAt: input.proposedAt ?? null,
      approvedAt: input.approvedAt ?? null,
      approvedByUserId: input.approvedByUserId ?? null,
      rejectedAt: null,
      rejectedByUserId: null,
      proposedFilmsCount: input.proposedFilmsCount ?? null,
      proposedSessionsCount: input.proposedSessionsCount ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }
}
