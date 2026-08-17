import { Test } from '@nestjs/testing';

import { ListEstablishmentsUseCase } from '~/modules/establishments/application/list-establishments.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';

describe('ListEstablishmentsUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';

  let useCase: ListEstablishmentsUseCase;
  let list: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    list = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListEstablishmentsUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { list },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListEstablishmentsUseCase);
  });

  it('returns paginated list scoped to owner and city', async () => {
    list.mockResolvedValue({
      items: [
        {
          id: '66666666-6666-4666-8666-666666666666',
          name: 'Padaria Central',
          category: null,
          addressSummary: null,
          isComplete: false,
          isActive: true,
          resumeGroupHint: 'profile',
        },
      ],
      total: 1,
    });

    const result = await useCase.execute({ ownerId, cityId });

    expect(list).toHaveBeenCalledWith({
      ownerId,
      cityId,
      page: 1,
      limit: 20,
    });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.resumeGroupHint).toBe('profile');
    expect(result.meta.total).toBe(1);
  });

  it('forwards pagination parameters', async () => {
    list.mockResolvedValue({ items: [], total: 0 });

    await useCase.execute({ ownerId, cityId, page: 2, limit: 10 });

    expect(list).toHaveBeenCalledWith({
      ownerId,
      cityId,
      page: 2,
      limit: 10,
    });
  });
});
