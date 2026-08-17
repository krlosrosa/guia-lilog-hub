import { EstablishmentAddress } from '~/modules/establishments/domain/establishment-address.vo';

describe('EstablishmentAddress', () => {
  const validInput = {
    cep: '17015-010',
    street: 'Av. Nações Unidas',
    number: '100',
    complement: 'Sala 2',
    neighborhood: 'Centro',
  };

  it('normalizes CEP digits and trims fields', () => {
    const address = EstablishmentAddress.create(validInput);

    expect(address.cep).toBe('17015010');
    expect(address.street).toBe('Av. Nações Unidas');
    expect(address.number).toBe('100');
    expect(address.complement).toBe('Sala 2');
    expect(address.neighborhood).toBe('Centro');
  });

  it('builds a summary for listings', () => {
    const address = EstablishmentAddress.create(validInput);
    expect(address.toSummary()).toBe(
      'Av. Nações Unidas, 100 — Centro',
    );
  });

  it.each([
    ['', '17015-010', '100', 'Centro'],
    ['17015-010', '', '100', 'Centro'],
    ['17015-010', 'Rua A', '', 'Centro'],
    ['17015-010', 'Rua A', '100', ''],
    ['123', 'Rua A', '100', 'Centro'],
  ])(
    'rejects invalid address cep=%j street=%j number=%j neighborhood=%j',
    (cep, street, number, neighborhood) => {
      expect(() =>
        EstablishmentAddress.create({ cep, street, number, neighborhood }),
      ).toThrow();
    },
  );

  it('accepts valid coordinates and display fields', () => {
    const address = EstablishmentAddress.create({
      ...validInput,
      lat: -23.55052,
      lng: -46.633308,
      city: 'São Paulo',
      state: 'SP',
    });

    expect(address.lat).toBe(-23.55052);
    expect(address.lng).toBe(-46.633308);
    expect(address.city).toBe('São Paulo');
    expect(address.state).toBe('SP');
  });

  it('accepts address without coordinates', () => {
    const address = EstablishmentAddress.create(validInput);

    expect(address.lat).toBeNull();
    expect(address.lng).toBeNull();
    expect(address.city).toBeNull();
    expect(address.state).toBeNull();
  });

  it.each([
    [91, -46.633308],
    [-91, -46.633308],
    [-23.55052, 181],
    [-23.55052, -181],
  ])('rejects out-of-range coordinates lat=%s lng=%s', (lat, lng) => {
    expect(() =>
      EstablishmentAddress.create({
        ...validInput,
        lat,
        lng,
      }),
    ).toThrow();
  });
});
