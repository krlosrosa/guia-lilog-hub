'use client';

import 'leaflet/dist/leaflet.css';
import './address-map-picker.css';

import L from 'leaflet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';

import { geocodeAddress, geocodeCity } from '~/lib/nominatim';

const FALLBACK_LAT = -15.78;
const FALLBACK_LNG = -47.93;
const KEYBOARD_STEP = 0.0001;
const DEFAULT_ZOOM = 15;

const defaultMarkerIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export type AddressMapPickerInnerProps = {
  initialLat?: number | null;
  initialLng?: number | null;
  cepLat?: number | null;
  cepLng?: number | null;
  allowCepCentroidFallback?: boolean;
  addressQuery?: string;
  cityName: string;
  stateCode: string;
  locationCleared?: boolean;
  onCoordinatesChange: (coords: { lat: number; lng: number } | null) => void;
};

type MapPosition = {
  lat: number;
  lng: number;
};

function MapClickHandler({
  onMapClick,
}: {
  onMapClick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(event) {
      onMapClick(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

function GeocodeMapRecenter({
  position,
  enabled,
}: {
  position: MapPosition;
  enabled: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    map.setView([position.lat, position.lng], map.getZoom() ?? DEFAULT_ZOOM);
  }, [enabled, map, position.lat, position.lng]);

  return null;
}

function DraggableMarker({
  position,
  onPositionChange,
}: {
  position: MapPosition;
  onPositionChange: (lat: number, lng: number) => void;
}) {
  const [markerPosition, setMarkerPosition] = useState(position);
  const isDraggingRef = useRef(false);
  const { lat, lng } = position;

  useEffect(() => {
    if (!isDraggingRef.current) {
      setMarkerPosition({ lat, lng });
    }
  }, [lat, lng]);

  return (
    <Marker
      draggable
      icon={defaultMarkerIcon}
      position={[markerPosition.lat, markerPosition.lng]}
      eventHandlers={{
        dragstart() {
          isDraggingRef.current = true;
        },
        drag(event) {
          setMarkerPosition({
            lat: event.latlng.lat,
            lng: event.latlng.lng,
          });
        },
        dragend(event) {
          isDraggingRef.current = false;
          const { lat, lng } = event.target.getLatLng();
          const next = { lat, lng };
          setMarkerPosition(next);
          onPositionChange(lat, lng);
        },
      }}
    />
  );
}

async function resolveDisplayPosition(
  addressQuery: string | undefined,
  cepHint: MapPosition | null,
  allowCepCentroidFallback: boolean,
  cityName: string,
  stateCode: string,
): Promise<MapPosition> {
  if (addressQuery?.trim()) {
    const addressPoint = await geocodeAddress(addressQuery);
    if (addressPoint) {
      return addressPoint;
    }
  }

  if (cepHint && allowCepCentroidFallback) {
    return cepHint;
  }

  const cityPoint = await geocodeCity(cityName, stateCode);
  if (cityPoint) {
    return cityPoint;
  }

  if (cepHint) {
    return cepHint;
  }

  return { lat: FALLBACK_LAT, lng: FALLBACK_LNG };
}

export function AddressMapPickerInner({
  initialLat,
  initialLng,
  cepLat,
  cepLng,
  allowCepCentroidFallback = true,
  addressQuery,
  cityName,
  stateCode,
  locationCleared = false,
  onCoordinatesChange,
}: AddressMapPickerInnerProps) {
  const savedPosition = useMemo<MapPosition | null>(() => {
    if (
      initialLat != null &&
      initialLng != null &&
      !Number.isNaN(initialLat) &&
      !Number.isNaN(initialLng) &&
      !locationCleared
    ) {
      return { lat: initialLat, lng: initialLng };
    }

    return null;
  }, [initialLat, initialLng, locationCleared]);

  const cepHintPosition = useMemo<MapPosition | null>(() => {
    if (
      cepLat != null &&
      cepLng != null &&
      !Number.isNaN(cepLat) &&
      !Number.isNaN(cepLng)
    ) {
      return { lat: cepLat, lng: cepLng };
    }

    return null;
  }, [cepLat, cepLng]);

  const [dragPosition, setDragPosition] = useState<MapPosition | null>(null);
  const [geocodedPosition, setGeocodedPosition] = useState<MapPosition>({
    lat: FALLBACK_LAT,
    lng: FALLBACK_LNG,
  });

  const position = dragPosition ?? savedPosition ?? geocodedPosition;
  const shouldRecenterFromGeocode =
    dragPosition === null && savedPosition === null;

  const updatePositionFromUser = useCallback(
    (lat: number, lng: number) => {
      const next = { lat, lng };
      setDragPosition(next);
      onCoordinatesChange(next);
    },
    [onCoordinatesChange],
  );

  useEffect(() => {
    if (dragPosition !== null || savedPosition !== null) {
      return;
    }

    let cancelled = false;

    void resolveDisplayPosition(
      addressQuery,
      cepHintPosition,
      allowCepCentroidFallback,
      cityName,
      stateCode,
    ).then((next) => {
      if (!cancelled) {
        setGeocodedPosition(next);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    addressQuery,
    allowCepCentroidFallback,
    cepHintPosition,
    cityName,
    stateCode,
    dragPosition,
    savedPosition,
  ]);

  useEffect(() => {
    if (locationCleared) {
      onCoordinatesChange(null);
      return;
    }

    onCoordinatesChange({ lat: position.lat, lng: position.lng });
  }, [locationCleared, onCoordinatesChange, position.lat, position.lng]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const stepByKey: Partial<Record<string, { lat: number; lng: number }>> = {
      ArrowUp: { lat: KEYBOARD_STEP, lng: 0 },
      ArrowDown: { lat: -KEYBOARD_STEP, lng: 0 },
      ArrowLeft: { lat: 0, lng: -KEYBOARD_STEP },
      ArrowRight: { lat: 0, lng: KEYBOARD_STEP },
    };

    const delta = stepByKey[event.key];
    if (!delta) {
      return;
    }

    event.preventDefault();
    updatePositionFromUser(
      position.lat + delta.lat,
      position.lng + delta.lng,
    );
  };

  return (
    <div className="space-y-2">
      <div
        role="application"
        aria-label="Mapa interativo para ajustar a localização do estabelecimento. Use as setas do teclado para mover o pin."
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="h-[280px] overflow-hidden rounded-lg border border-[var(--color-border-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-default)] focus-visible:ring-offset-2"
      >
        <MapContainer
          center={[position.lat, position.lng]}
          zoom={DEFAULT_ZOOM}
          scrollWheelZoom
          className="h-full w-full"
          style={{ height: '100%', minHeight: 280 }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <DraggableMarker
            position={position}
            onPositionChange={updatePositionFromUser}
          />
          <MapClickHandler onMapClick={updatePositionFromUser} />
          <GeocodeMapRecenter
            position={geocodedPosition}
            enabled={shouldRecenterFromGeocode}
          />
        </MapContainer>
      </div>
      <p
        aria-live="polite"
        aria-atomic="true"
        className="text-sm text-foreground"
      >
        Lat: {position.lat.toFixed(6)} / Lng: {position.lng.toFixed(6)}
      </p>
    </div>
  );
}
