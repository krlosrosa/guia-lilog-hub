import { Test } from '@nestjs/testing';

import { ListFranchiseesUseCase } from '~/modules/franchisees/application/list-franchisees.use-case';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

describe('ListFranchiseesUseCase', () => {
  let useCase: ListFranchiseesUseCase;
  let list: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    list = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListFranchiseesUseCase,
        {
          provide: FranchiseeRepository,
          useValue: { list },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListFranchiseesUseCase);
  });

  it('applies default pagination and returns list items', async () => {
    list.mockResolvedValue({
      items: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Maria Santos',
          email: 'maria@example.com',
          phone: '21987654321',
          commissionRate: 10,
          cityCount: 2,
          isActive: true,
        },
      ],
      total: 1,
    });

    const result = await useCase.execute({});

    expect(list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      search: undefined,
      cityId: undefined,
      isActive: undefined,
    });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.name).toBe('Maria Santos');
    expect(result.meta).toEqual({
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it('caps limit at 100 and forwards filters', async () => {
    list.mockResolvedValue({ items: [], total: 0 });

    await useCase.execute({
      page: 2,
      limit: 500,
      search: 'maria',
      cityId: '22222222-2222-4222-8222-222222222222',
      isActive: false,
    });

    expect(list).toHaveBeenCalledWith({
      page: 2,
      limit: 100,
      search: 'maria',
      cityId: '22222222-2222-4222-8222-222222222222',
      isActive: false,
    });
  });
});
