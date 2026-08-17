import { TaxonomyHierarchyService } from '~/modules/discovery/domain/taxonomy-hierarchy.service';

describe('TaxonomyHierarchyService', () => {
  const service = new TaxonomyHierarchyService();

  it('detects a direct cycle when parent equals the category id', () => {
    expect(
      service.wouldCreateCycle('category-a', 'category-a', []),
    ).toBe(true);
  });

  it('detects an indirect cycle when proposed parent is a descendant', () => {
    expect(
      service.wouldCreateCycle('category-a', 'grandchild', [
        'child',
        'grandchild',
      ]),
    ).toBe(true);
  });

  it('allows reparenting to a valid ancestor outside the subtree', () => {
    expect(
      service.wouldCreateCycle('child', 'root', ['grandchild']),
    ).toBe(false);
  });

  it('allows promoting a category to root', () => {
    expect(
      service.wouldCreateCycle('child', null, ['grandchild']),
    ).toBe(false);
  });
});
