import { Test } from '@nestjs/testing';

import { ToggleEstablishmentStatusUseCase } from '~/modules/establishments/application/toggle-establishment-status.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('ToggleEstablishmentStatusUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: ToggleEstablishmentStatusUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  const scopedInput = {
    establishmentId,
    ownerId,
    cityId,
  };

  beforeEach(async () => {
    findById = vi.fn();
    save = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ToggleEstablishmentStatusUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById, save },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ToggleEstablishmentStatusUseCase);
  });

  it('deactivates establishment independent of completeness', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      isActive: false,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.isActive).toBe(false);
      expect(result.establishment.isComplete).toBe(false);
    }

    expect(save).toHaveBeenCalledWith(establishment);
  });

  it('reactivates establishment', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    establishment.setActive(false);
    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      isActive: true,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.isActive).toBe(true);
    }
  });
});
