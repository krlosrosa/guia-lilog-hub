/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('~/features/establishment-owner/address-map-picker.inner', () => ({
  AddressMapPickerInner: ({
    onCoordinatesChange,
  }: {
    onCoordinatesChange: (coords: { lat: number; lng: number } | null) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onCoordinatesChange({ lat: -22.315486, lng: -49.063271 })
      }
    >
      Simular movimento do pin
    </button>
  ),
}));

import { AddressMapPicker } from '~/features/establishment-owner/address-map-picker';

describe('AddressMapPicker', () => {
  it('calls onCoordinatesChange with null when removing pin', async () => {
    const user = userEvent.setup();
    const onCoordinatesChange = vi.fn();

    render(
      <AddressMapPicker
        cityName="Bauru"
        stateCode="SP"
        initialLat={-22.315486}
        initialLng={-49.063271}
        onCoordinatesChange={onCoordinatesChange}
      />,
    );

    onCoordinatesChange.mockClear();
    await user.click(screen.getByRole('button', { name: 'Remover pin' }));

    expect(onCoordinatesChange).toHaveBeenCalledWith(null);
  });

  it('calls onCoordinatesChange when pin moves', async () => {
    const user = userEvent.setup();
    const onCoordinatesChange = vi.fn();

    render(
      <AddressMapPicker
        cityName="Bauru"
        stateCode="SP"
        onCoordinatesChange={onCoordinatesChange}
      />,
    );

    await user.click(
      await screen.findByRole('button', { name: 'Simular movimento do pin' }),
    );

    expect(onCoordinatesChange).toHaveBeenCalledWith({
      lat: -22.315486,
      lng: -49.063271,
    });
  });
});
