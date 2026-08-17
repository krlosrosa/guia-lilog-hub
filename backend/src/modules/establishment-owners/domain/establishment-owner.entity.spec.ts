import { PROFILE_PHONE_REQUIRED_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

describe('EstablishmentOwner', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  it('creates a new owner without phone as profile incomplete', () => {
    const owner = EstablishmentOwner.createNew({
      userId,
      name: 'Owner Name',
    });

    expect(owner.userId).toBe(userId);
    expect(owner.name).toBe('Owner Name');
    expect(owner.phone).toBeNull();
    expect(owner.profileComplete).toBe(false);
    expect(owner.isActive).toBe(true);
  });

  it('reports profileComplete when phone is set', () => {
    const owner = new EstablishmentOwner({
      userId,
      name: 'Owner Name',
      phone: '11987654321',
    });

    expect(owner.profileComplete).toBe(true);
    expect(owner.phone).toBe('11987654321');
  });

  it('updates phone through BrazilianPhone normalization', () => {
    const owner = EstablishmentOwner.createNew({
      userId,
      name: 'Owner Name',
    });

    owner.updatePhone('(11) 98765-4321');

    expect(owner.phone).toBe('11987654321');
    expect(owner.profileComplete).toBe(true);
  });

  it('rejects invalid phone on update', () => {
    const owner = EstablishmentOwner.createNew({
      userId,
      name: 'Owner Name',
    });

    expect(() => owner.updatePhone('123')).toThrow();
  });

  it('returns PROFILE_PHONE_REQUIRED when profile is incomplete', () => {
    const owner = EstablishmentOwner.createNew({
      userId,
      name: 'Owner Name',
    });

    expect(owner.getProfileIncompleteReason()).toBe(PROFILE_PHONE_REQUIRED_REASON);
  });

  it('returns null profile incomplete reason when phone is set', () => {
    const owner = new EstablishmentOwner({
      userId,
      name: 'Owner Name',
      phone: '11987654321',
    });

    expect(owner.getProfileIncompleteReason()).toBeNull();
  });
});
