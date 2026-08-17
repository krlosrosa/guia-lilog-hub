import { CatalogItem } from '~/modules/billing/domain/catalog-item.entity';

describe('CatalogItem', () => {
  it('is contractable when active', () => {
    const item = CatalogItem.createNew({
      type: 'MODULE',
      name: 'Destaque',
      price: 29.9,
    });

    expect(item.isContractable()).toBe(true);
    expect(item.toDto().isContractable).toBe(true);
  });

  it('stops being contractable when deactivated but remains in DTO (RF05)', () => {
    const item = CatalogItem.createNew({
      type: 'SERVICE',
      name: 'Fotos profissionais',
      price: 150,
    });

    item.deactivate();

    expect(item.isActive).toBe(false);
    expect(item.isContractable()).toBe(false);
    expect(item.toDto().name).toBe('Fotos profissionais');
  });
});
