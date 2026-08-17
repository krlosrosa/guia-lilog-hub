import { InMemoryExtractionTemplateRepository } from '~/testing/in-memory-extraction-template.repository';

const validDefinition = {
  schemaVersion: 1 as const,
  filmContainer: { selector: '.film' },
  film: { title: { selector: '.title', transform: 'trim' as const } },
  sessionContainer: { selector: '.session' },
  session: {
    startTime: { selector: '.time', transform: 'time' as const },
    date: { selector: '.date', transform: 'date' as const },
  },
};

describe('InMemoryExtractionTemplateRepository (PROPOSED lifecycle)', () => {
  const cinemaId = 'cinema-1';
  const userId = 'user-1';

  it('createProposedVersion keeps at most one PROPOSED per cinema', async () => {
    const repository = new InMemoryExtractionTemplateRepository();

    const first = await repository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.8,
      proposedFilmsCount: 2,
      proposedSessionsCount: 3,
    });

    const second = await repository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.75,
      proposedFilmsCount: 2,
      proposedSessionsCount: 4,
    });

    expect(first.status).toBe('SUPERSEDED');
    expect(second.status).toBe('PROPOSED');
    expect(await repository.findProposedByCinemaId(cinemaId)).toEqual(second);
    expect(await repository.findActiveByCinemaId(cinemaId)).toBeNull();
  });

  it('activateProposed promotes candidate and supersedes previous ACTIVE', async () => {
    const repository = new InMemoryExtractionTemplateRepository();

    const active = await repository.createActiveVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.95,
    });

    const proposed = await repository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.8,
    });

    const activated = await repository.activateProposed(
      cinemaId,
      proposed.id,
      userId,
    );

    expect(activated?.status).toBe('ACTIVE');
    expect(activated?.approvedByUserId).toBe(userId);
    expect(repository.getAll().filter((record) => record.status === 'ACTIVE'))
      .toHaveLength(1);
    expect(
      repository.getAll().find((record) => record.id === active.id)?.status,
    ).toBe('SUPERSEDED');
  });

  it('rejectProposed marks candidate as REJECTED without activating', async () => {
    const repository = new InMemoryExtractionTemplateRepository();

    const proposed = await repository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.8,
    });

    await repository.rejectProposed(cinemaId, proposed.id, userId);

    expect(await repository.findProposedByCinemaId(cinemaId)).toBeNull();
    expect(
      repository.getAll().find((record) => record.id === proposed.id)?.status,
    ).toBe('REJECTED');
    expect(await repository.findActiveByCinemaId(cinemaId)).toBeNull();
  });

  it('findActiveByCinemaId ignores PROPOSED records', async () => {
    const repository = new InMemoryExtractionTemplateRepository();

    await repository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.8,
    });

    expect(await repository.findActiveByCinemaId(cinemaId)).toBeNull();
  });
});
