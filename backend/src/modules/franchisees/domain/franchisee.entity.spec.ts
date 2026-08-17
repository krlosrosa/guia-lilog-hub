import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('Franchisee', () => {
  const userId = '11111111-1111-1111-1111-111111111111';

  it('creates a new franchisee as active', () => {
    const franchisee = Franchisee.createNew({
      userId,
      name: 'João Silva',
      phone: '(11) 98765-4321',
      commissionRate: 12.5,
    });

    expect(franchisee.userId).toBe(userId);
    expect(franchisee.isActive).toBe(true);
    expect(franchisee.name.toString()).toBe('João Silva');
    expect(franchisee.phone.toString()).toBe('11987654321');
    expect(franchisee.commissionRate.toNumber()).toBe(12.5);
  });

  it('updates name, phone and commission rate through value objects', () => {
    const franchisee = Franchisee.createNew({
      userId,
      name: 'Old Name',
      phone: '1133334444',
      commissionRate: 10,
    });

    franchisee.updateDetails({
      name: 'Maria Souza',
      phone: '(21) 99876-5432',
      commissionRate: 25.75,
    });

    expect(franchisee.name.toString()).toBe('Maria Souza');
    expect(franchisee.phone.toString()).toBe('21998765432');
    expect(franchisee.commissionRate.toNumber()).toBe(25.75);
  });

  it('toggles isActive without soft delete', () => {
    const franchisee = Franchisee.createNew({
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 10,
    });

    franchisee.setActive(false);

    expect(franchisee.isActive).toBe(false);
    expect(franchisee.isDeleted).toBe(false);
    expect(franchisee.deletedAt).toBeNull();
  });

  it('maps entity state to dto', () => {
    const franchisee = Franchisee.createNew({
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 10,
    });

    const dto = franchisee.toDto();

    expect(dto).toMatchObject({
      id: franchisee.id,
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 10,
      asaasWalletId: null,
      isActive: true,
    });
    expect(dto.createdAt).toBe(franchisee.createdAt.toISOString());
    expect(dto.updatedAt).toBe(franchisee.updatedAt.toISOString());
  });

  it('links and unlinks Asaas wallet through value object', () => {
    const walletId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
    const franchisee = Franchisee.createNew({
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 10,
    });

    franchisee.linkWallet(walletId);

    expect(franchisee.asaasWalletId?.toString()).toBe(walletId);
    expect(franchisee.toDto().asaasWalletId).toBe(walletId);

    franchisee.unlinkWallet();

    expect(franchisee.asaasWalletId).toBeNull();
    expect(franchisee.toDto().asaasWalletId).toBeNull();
  });

  it('rejects invalid value objects on construction', () => {
    expect(() =>
      Franchisee.createNew({
        userId,
        name: 'A',
        phone: '11987654321',
        commissionRate: 10,
      }),
    ).toThrow();

    expect(() =>
      Franchisee.createNew({
        userId,
        name: 'João Silva',
        phone: '123',
        commissionRate: 10,
      }),
    ).toThrow();

    expect(() =>
      Franchisee.createNew({
        userId,
        name: 'João Silva',
        phone: '11987654321',
        commissionRate: 150,
      }),
    ).toThrow();
  });
});
