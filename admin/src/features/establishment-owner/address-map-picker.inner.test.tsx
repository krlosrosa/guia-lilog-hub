/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const geocodeAddress = vi.fn();
const geocodeCity = vi.fn();
const setView = vi.fn();

let mapEventHandlers: {
  click?: (event: { latlng: { lat: number; lng: number } }) => void;
} = {};

vi.mock('~/lib/nominatim', () => ({
  geocodeAddress: (...args: unknown[]) => geocodeAddress(...args),
  geocodeCity: (...args: unknown[]) => geocodeCity(...args),
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="map-container">
      {children}
      <button
        type="button"
        data-testid="map-surface"
        onClick={() =>
          mapEventHandlers.click?.({
            latlng: { lat: -22.32, lng: -49.07 },
          })
        }
      >
        Mapa
      </button>
    </div>
  ),
  TileLayer: () => null,
  Marker: ({
    position,
    eventHandlers,
  }: {
    position: [number, number];
    eventHandlers?: {
      dragend?: (event: {
        target: { getLatLng: () => { lat: number; lng: number } };
      }) => void;
    };
  }) => (
    <button
      type="button"
      data-testid="marker"
      data-lat={position[0]}
      data-lng={position[1]}
      onClick={() =>
        eventHandlers?.dragend?.({
          target: {
            getLatLng: () => ({
              lat: position[0] + 0.001,
              lng: position[1] + 0.001,
            }),
          },
        })
      }
    >
      Pin
    </button>
  ),
  useMap: () => ({
    setView,
    getZoom: () => 15,
  }),
  useMapEvents: (handlers: {
    click?: (event: { latlng: { lat: number; lng: number } }) => void;
  }) => {
    mapEventHandlers = handlers;
    return null;
  },
}));

import { AddressMapPickerInner } from '~/features/establishment-owner/address-map-picker.inner';

describe('AddressMapPickerInner', () => {
  beforeEach(() => {
    mapEventHandlers = {};
    setView.mockClear();
    geocodeAddress.mockReset();
    geocodeCity.mockReset();
  });

  it('updates coordinates when the map is clicked', async () => {
    const user = userEvent.setup();
    const onCoordinatesChange = vi.fn();

    geocodeAddress.mockResolvedValue({ lat: -22.315486, lng: -49.063271 });
    geocodeCity.mockResolvedValue(null);

    render(
      <AddressMapPickerInner
        addressQuery="Rua A, 10, Bauru, SP"
        cityName="Bauru"
        stateCode="SP"
        onCoordinatesChange={onCoordinatesChange}
      />,
    );

    await waitFor(() => {
      expect(geocodeAddress).toHaveBeenCalled();
    });

    await user.click(screen.getByTestId('map-surface'));

    expect(onCoordinatesChange).toHaveBeenCalledWith({
      lat: -22.32,
      lng: -49.07,
    });
    expect(screen.getByText(/Lat: -22\.320000 \/ Lng: -49\.070000/)).toBeInTheDocument();
  });

  it('updates coordinates when the pin is dragged', async () => {
    const user = userEvent.setup();
    const onCoordinatesChange = vi.fn();

    geocodeAddress.mockResolvedValue({ lat: -22.315486, lng: -49.063271 });
    geocodeCity.mockResolvedValue(null);

    render(
      <AddressMapPickerInner
        addressQuery="Rua A, 10, Bauru, SP"
        cityName="Bauru"
        stateCode="SP"
        onCoordinatesChange={onCoordinatesChange}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('marker')).toHaveAttribute('data-lat', '-22.315486');
    });

    await user.click(screen.getByTestId('marker'));

    expect(onCoordinatesChange).toHaveBeenCalledWith({
      lat: -22.314486,
      lng: -49.062271,
    });
  });

  it('recenters the map only while waiting for geocode', async () => {
    geocodeAddress.mockResolvedValue({ lat: -22.315486, lng: -49.063271 });
    geocodeCity.mockResolvedValue(null);

    render(
      <AddressMapPickerInner
        addressQuery="Rua A, 10, Bauru, SP"
        cityName="Bauru"
        stateCode="SP"
        onCoordinatesChange={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(setView).toHaveBeenCalledWith([-22.315486, -49.063271], 15);
    });

    setView.mockClear();

    const user = userEvent.setup();
    await user.click(screen.getByTestId('map-surface'));

    await waitFor(() => {
      expect(setView).not.toHaveBeenCalled();
    });
  });

  it('uses cep coordinates before city fallback when address geocode is unavailable', async () => {
    geocodeAddress.mockResolvedValue(null);
    geocodeCity.mockResolvedValue({ lat: -15.78, lng: -47.93 });

    render(
      <AddressMapPickerInner
        cepLat={-22.78556}
        cepLng={-43.31167}
        allowCepCentroidFallback
        cityName="Duque de Caxias"
        stateCode="RJ"
        onCoordinatesChange={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Lat: -22\.785560 \/ Lng: -43\.311670/)).toBeInTheDocument();
    });

    expect(geocodeCity).not.toHaveBeenCalled();
  });

  it('syncs map position into hidden coordinates before submit', async () => {
    geocodeAddress.mockResolvedValue({ lat: -22.740916, lng: -43.311107 });
    geocodeCity.mockResolvedValue(null);
    const onCoordinatesChange = vi.fn();

    render(
      <AddressMapPickerInner
        addressQuery="Rua Frei Mauro Chagas, 120, Vila Rosário, Duque de Caxias, RJ"
        allowCepCentroidFallback={false}
        cityName="Duque de Caxias"
        stateCode="RJ"
        onCoordinatesChange={onCoordinatesChange}
      />,
    );

    await waitFor(() => {
      expect(onCoordinatesChange).toHaveBeenCalledWith({
        lat: -22.740916,
        lng: -43.311107,
      });
    });
  });

  it('prefers street geocode over imprecise cep centroid when bairro is known', async () => {
    geocodeAddress.mockResolvedValue({ lat: -22.740916, lng: -43.311107 });
    geocodeCity.mockResolvedValue({ lat: -22.78556, lng: -43.31167 });

    render(
      <AddressMapPickerInner
        addressQuery="Rua Frei Mauro Chagas, 120, Vila Rosário, Duque de Caxias, RJ"
        cepLat={-22.78556}
        cepLng={-43.31167}
        allowCepCentroidFallback={false}
        cityName="Duque de Caxias"
        stateCode="RJ"
        onCoordinatesChange={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Lat: -22\.740916 \/ Lng: -43\.311107/)).toBeInTheDocument();
    });

    expect(geocodeAddress).toHaveBeenCalledWith(
      'Rua Frei Mauro Chagas, 120, Vila Rosário, Duque de Caxias, RJ',
    );
  });
});
