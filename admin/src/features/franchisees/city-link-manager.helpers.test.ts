import {
  canRemoveCityLink,
  formatCityLinkLabel,
  formatCityLinkSubtitle,
  getFirstName,
  getNameInitials,
  isLastCityLink,
  LAST_CITY_REMOVE_TITLE,
} from '~/features/franchisees/city-link-manager.helpers';

describe('city-link-manager helpers', () => {
  it('isLastCityLink is true only for a single city', () => {
    expect(isLastCityLink(0)).toBe(true);
    expect(isLastCityLink(1)).toBe(true);
    expect(isLastCityLink(2)).toBe(false);
  });

  it('canRemoveCityLink requires more than one city', () => {
    expect(canRemoveCityLink(1)).toBe(false);
    expect(canRemoveCityLink(2)).toBe(true);
  });

  it('LAST_CITY_REMOVE_TITLE explains the constraint', () => {
    expect(LAST_CITY_REMOVE_TITLE).toContain('ao menos uma cidade');
  });

  it('formatCityLinkLabel combines name and UF', () => {
    expect(formatCityLinkLabel({ name: 'Campinas', stateCode: 'SP' })).toBe(
      'Campinas — SP',
    );
  });

  it('formatCityLinkSubtitle includes slug', () => {
    expect(
      formatCityLinkSubtitle({ stateCode: 'SP', slug: 'campinas-sp' }),
    ).toBe('SP · slug: campinas-sp');
  });

  it('getNameInitials derives two-letter initials', () => {
    expect(getNameInitials('Marcos Silva')).toBe('MS');
    expect(getNameInitials('Ana')).toBe('AN');
    expect(getNameInitials('')).toBe('?');
  });

  it('getFirstName returns the leading token', () => {
    expect(getFirstName('Marcos Silva')).toBe('Marcos');
    expect(getFirstName('Ana')).toBe('Ana');
  });
});
