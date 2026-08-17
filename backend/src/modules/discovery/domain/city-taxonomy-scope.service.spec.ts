import {
  CityTaxonomyScopeService,
  type ScopedTaxonomyRow,
} from '~/modules/discovery/domain/city-taxonomy-scope.service';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

describe('CityTaxonomyScopeService', () => {
  const service = new CityTaxonomyScopeService();
  const cityA = '11111111-1111-4111-8111-111111111111';
  const cityB = '22222222-2222-4222-8222-222222222222';

  const globalRow = (): ScopedTaxonomyRow => ({
    scope: 'GLOBAL',
    cityId: null,
  });

  const localRow = (cityId: string): ScopedTaxonomyRow => ({
    scope: 'LOCAL',
    cityId,
  });

  describe('assertEditable', () => {
    it('rejects global rows as read-only', () => {
      expect(service.assertEditable(globalRow(), cityA)).toEqual({
        success: false,
        reason: DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
      });
    });

    it('allows local rows from the same city', () => {
      expect(service.assertEditable(localRow(cityA), cityA)).toEqual({
        success: true,
      });
    });

    it('rejects local rows from another city', () => {
      expect(service.assertEditable(localRow(cityB), cityA)).toEqual({
        success: false,
        reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
      });
    });

    it('treats scope GLOBAL with a cityId as read-only', () => {
      expect(
        service.assertEditable({ scope: 'GLOBAL', cityId: cityA }, cityA),
      ).toEqual({
        success: false,
        reason: DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
      });
    });

    it('treats scope LOCAL with null cityId as read-only', () => {
      expect(
        service.assertEditable({ scope: 'LOCAL', cityId: null }, cityA),
      ).toEqual({
        success: false,
        reason: DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
      });
    });
  });

  describe('assertParentScope', () => {
    it('allows a null parent (root category)', () => {
      expect(service.assertParentScope(null, cityA)).toEqual({ success: true });
    });

    it('allows a global parent', () => {
      expect(service.assertParentScope(globalRow(), cityA)).toEqual({
        success: true,
      });
    });

    it('allows a local parent from the same city', () => {
      expect(service.assertParentScope(localRow(cityA), cityA)).toEqual({
        success: true,
      });
    });

    it('rejects a local parent from another city', () => {
      expect(service.assertParentScope(localRow(cityB), cityA)).toEqual({
        success: false,
        reason: DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
      });
    });
  });

  describe('assertLinkScope', () => {
    const linkMatrix: Array<{
      label: string;
      category: ScopedTaxonomyRow;
      attribute: ScopedTaxonomyRow;
      expected: ReturnType<CityTaxonomyScopeService['assertLinkScope']>;
    }> = [
      {
        label: 'global category + global attribute',
        category: globalRow(),
        attribute: globalRow(),
        expected: {
          success: false,
          reason: DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
        },
      },
      {
        label: 'global category + local attribute (same city)',
        category: globalRow(),
        attribute: localRow(cityA),
        expected: { success: true },
      },
      {
        label: 'global category + local attribute (other city)',
        category: globalRow(),
        attribute: localRow(cityB),
        expected: { success: true },
      },
      {
        label: 'local category (same city) + global attribute',
        category: localRow(cityA),
        attribute: globalRow(),
        expected: { success: true },
      },
      {
        label: 'local category (same city) + local attribute (same city)',
        category: localRow(cityA),
        attribute: localRow(cityA),
        expected: { success: true },
      },
      {
        label: 'local category (same city) + local attribute (other city)',
        category: localRow(cityA),
        attribute: localRow(cityB),
        expected: { success: true },
      },
      {
        label: 'local category (other city) + global attribute',
        category: localRow(cityB),
        attribute: globalRow(),
        expected: { success: true },
      },
      {
        label: 'local category (other city) + local attribute (same city)',
        category: localRow(cityB),
        attribute: localRow(cityA),
        expected: { success: true },
      },
      {
        label: 'local category (other city) + local attribute (other city)',
        category: localRow(cityB),
        attribute: localRow(cityB),
        expected: { success: true },
      },
    ];

    it.each(linkMatrix)(
      '$label → $expected.success',
      ({ category, attribute, expected }) => {
        expect(service.assertLinkScope(category, attribute, cityA)).toEqual(
          expected,
        );
      },
    );
  });
});
