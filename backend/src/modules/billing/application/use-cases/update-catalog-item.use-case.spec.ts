import { Test } from '@nestjs/testing';

import { UpdateCatalogItemUseCase } from '~/modules/billing/application/use-cases/update-catalog-item.use-case';
import { CATALOG_ITEM_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import { CatalogItem } from '~/modules/billing/domain/catalog-item.entity';

describe('UpdateCatalogItemUseCase', () => {
  let useCase: UpdateCatalogItemUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findById = vi.fn();
    save = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        UpdateCatalogItemUseCase,
        {
          provide: CatalogItemRepository,
          useValue: { findById, save },
        },
      ],
    }).compile();

    useCase = moduleRef.get(UpdateCatalogItemUseCase);
  });

  it('returns not found when catalog item is missing', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({ id: 'missing-id', isActive: false });

    expect(result).toEqual({
      success: false,
      reason: CATALOG_ITEM_NOT_FOUND_REASON,
    });
  });

  it('deactivates item so it is no longer contractable (RF05)', async () => {
    const item = CatalogItem.createNew({
      type: 'MODULE',
      name: 'Destaque',
      price: 29.9,
    });

    findById.mockResolvedValue(item);

    const result = await useCase.execute({ id: item.id, isActive: false });

    expect(save).toHaveBeenCalledWith(item);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.catalogItem.isContractable).toBe(false);
      expect(result.catalogItem.isActive).toBe(false);
    }
  });
});
