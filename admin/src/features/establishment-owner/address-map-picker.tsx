'use client';

import dynamic from 'next/dynamic';
import { useCallback, useState } from 'react';

import { Button } from '~/components/ui/button';

export type AddressMapPickerProps = {
  initialLat?: number | null;
  initialLng?: number | null;
  cepLat?: number | null;
  cepLng?: number | null;
  allowCepCentroidFallback?: boolean;
  addressQuery?: string;
  cityName: string;
  stateCode: string;
  onCoordinatesChange?: (coords: { lat: number; lng: number } | null) => void;
};

const AddressMapPickerInner = dynamic(
  () =>
    import('./address-map-picker.inner').then(
      (module) => module.AddressMapPickerInner,
    ),
  {
    ssr: false,
    loading: () => (
      <p className="text-sm text-[var(--color-text-muted)]">Carregando mapa…</p>
    ),
  },
);

export function AddressMapPicker({
  initialLat,
  initialLng,
  cepLat,
  cepLng,
  allowCepCentroidFallback,
  addressQuery,
  cityName,
  stateCode,
  onCoordinatesChange,
}: AddressMapPickerProps) {
  const [locationCleared, setLocationCleared] = useState(false);

  const handleCoordinatesChange = useCallback(
    (next: { lat: number; lng: number } | null) => {
      if (next) {
        setLocationCleared(false);
      }
      onCoordinatesChange?.(next);
    },
    [onCoordinatesChange],
  );

  const handleRemovePin = () => {
    setLocationCleared(true);
    onCoordinatesChange?.(null);
  };

  return (
    <div className="space-y-3">
      <AddressMapPickerInner
        key={locationCleared ? 'cleared' : 'active'}
        initialLat={initialLat}
        initialLng={initialLng}
        cepLat={cepLat}
        cepLng={cepLng}
        allowCepCentroidFallback={allowCepCentroidFallback}
        addressQuery={addressQuery}
        cityName={cityName}
        stateCode={stateCode}
        locationCleared={locationCleared}
        onCoordinatesChange={handleCoordinatesChange}
      />

      <Button type="button" variant="outline" size="sm" onClick={handleRemovePin}>
        Remover pin
      </Button>
    </div>
  );
}
