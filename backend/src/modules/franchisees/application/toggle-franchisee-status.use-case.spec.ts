import { Test } from '@nestjs/testing';

import { ToggleFranchiseeStatusUseCase } from '~/modules/franchisees/application/toggle-franchisee-status.use-case';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_REACTIVATION_CONFLICT_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('ToggleFranchiseeStatusUseCase', () => {
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  const cityId = '33333333-3333-4333-8333-333333333333';
  let existing: Franchisee;

  let useCase: ToggleFranchiseeStatusUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;
  let hasActiveFranchiseeOnCity: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existing = new Franchisee({
      id: franchiseeId,
      userId: '22222222-2222-4222-8222-222222222222',
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 10,
    });

    findById = vi.fn();
    listCitiesByFranchiseeId = vi.fn();
    hasActiveFranchiseeOnCity = vi.fn();
    save = vi.fn(async (franchisee: Franchisee) => franchisee);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ToggleFranchiseeStatusUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            findById,
            listCitiesByFranchiseeId,
            hasActiveFranchiseeOnCity,
            save,
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ToggleFranchiseeStatusUseCase);
  });

  it('deactivates franchisee without checking city conflicts', async () => {
    findById.mockResolvedValue(existing);

    const result = await useCase.execute({ id: franchiseeId, isActive: false });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.franchisee.isActive).toBe(false);
    }
    expect(listCitiesByFranchiseeId).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith(existing);
  });

  it('reactivates franchisee when linked cities are available', async () => {
    existing.setActive(false);
    findById.mockResolvedValue(existing);
    listCitiesByFranchiseeId.mockResolvedValue([
      {
        cityId,
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
        isActive: true,
      },
    ]);
    hasActiveFranchiseeOnCity.mockResolvedValue(false);

    const result = await useCase.execute({ id: franchiseeId, isActive: true });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.franchisee.isActive).toBe(true);
    }
    expect(hasActiveFranchiseeOnCity).toHaveBeenCalledWith(cityId, franchiseeId);
    expect(save).toHaveBeenCalledWith(existing);
  });

  it('returns FRANCHISEE_REACTIVATION_CONFLICT when a linked city is occupied', async () => {
    existing.setActive(false);
    findById.mockResolvedValue(existing);
    listCitiesByFranchiseeId.mockResolvedValue([
      {
        cityId,
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
        isActive: true,
      },
    ]);
    hasActiveFranchiseeOnCity.mockResolvedValue(true);

    const result = await useCase.execute({ id: franchiseeId, isActive: true });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_REACTIVATION_CONFLICT_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_NOT_FOUND when franchisee does not exist', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({ id: franchiseeId, isActive: true });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });
});
