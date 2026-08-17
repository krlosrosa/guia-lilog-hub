'use client';

import { Clock, Globe, Mail, MapPin, Phone } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  buildBusinessHoursRows,
  buildFullAddress,
  buildMapsUrl,
  normalizePhoneHref,
  normalizeWhatsAppHref,
} from '~/lib/establishment-display';
import type { PublicEstablishmentDetailDto } from '~/lib/establishments';
import { cn } from '~/lib/utils';

interface EstablishmentDetailPanelProps {
  establishment: PublicEstablishmentDetailDto;
}

function ContactRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof MapPin;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="text-sm font-medium text-foreground">{children}</div>
      </div>
    </div>
  );
}

export function EstablishmentDetailPanel({
  establishment,
}: EstablishmentDetailPanelProps) {
  const fullAddress = buildFullAddress(establishment);
  const mapsUrl = buildMapsUrl({
    lat: establishment.lat,
    lng: establishment.lng,
    addressSummary: establishment.addressSummary,
  });
  const phoneHref = normalizePhoneHref(establishment.phone);
  const whatsappHref = normalizeWhatsAppHref(establishment.whatsapp);
  const hoursRows = buildBusinessHoursRows(establishment.businessHours);
  const hasHours = hoursRows.some((row) => row.value !== '—');
  const hasPhotos = establishment.photos.length > 0;

  return (
    <div className="establishment-detail-panel space-y-4">
      {establishment.description ? (
        <section className="rounded-2xl bg-card p-4 shadow-[0_4px_24px_-6px_rgb(0_0_0_/_0.08)] ring-1 ring-border/60">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Sobre
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-foreground">
            {establishment.description}
          </p>
        </section>
      ) : null}

      <section
        aria-labelledby="establishment-contact-heading"
        className="rounded-2xl bg-card p-4 shadow-[0_4px_24px_-6px_rgb(0_0_0_/_0.08)] ring-1 ring-border/60"
      >
        <h2
          id="establishment-contact-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Informações
        </h2>
        <div className="mt-4 space-y-4">
          {fullAddress ? (
            <ContactRow icon={MapPin} label="Endereço">
              <p>{fullAddress}</p>
              {mapsUrl ? (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex text-sm font-semibold text-primary hover:underline"
                >
                  Ver no mapa
                </a>
              ) : null}
            </ContactRow>
          ) : null}

          {phoneHref ? (
            <ContactRow icon={Phone} label="Telefone">
              <a href={phoneHref} className="text-primary hover:underline">
                {establishment.phone}
              </a>
            </ContactRow>
          ) : null}

          {whatsappHref ? (
            <ContactRow icon={Phone} label="WhatsApp">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                {establishment.whatsapp}
              </a>
            </ContactRow>
          ) : null}

          {establishment.email ? (
            <ContactRow icon={Mail} label="E-mail">
              <a
                href={`mailto:${establishment.email}`}
                className="break-all text-primary hover:underline"
              >
                {establishment.email}
              </a>
            </ContactRow>
          ) : null}

          {establishment.instagramOrSite ? (
            <ContactRow icon={Globe} label="Site ou Instagram">
              <a
                href={
                  establishment.instagramOrSite.startsWith('http')
                    ? establishment.instagramOrSite
                    : `https://${establishment.instagramOrSite}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-primary hover:underline"
              >
                {establishment.instagramOrSite}
              </a>
            </ContactRow>
          ) : null}
        </div>
      </section>

      {hasHours ? (
        <section className="rounded-2xl bg-card p-4 shadow-[0_4px_24px_-6px_rgb(0_0_0_/_0.08)] ring-1 ring-border/60">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Horário de funcionamento
            </h2>
          </div>
          <ul className="mt-3 space-y-2">
            {hoursRows.map((row) => (
              <li
                key={row.dayKey}
                className={cn(
                  'flex items-center justify-between rounded-lg px-2 py-1.5 text-sm',
                  row.isToday && 'bg-primary/5 font-semibold text-primary',
                )}
              >
                <span>{row.label}</span>
                <span className={row.isToday ? 'text-primary' : 'text-muted-foreground'}>
                  {row.value}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hasPhotos ? (
        <section className="rounded-2xl bg-card p-4 shadow-[0_4px_24px_-6px_rgb(0_0_0_/_0.08)] ring-1 ring-border/60">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Fotos
          </h2>
          <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-hide">
            {establishment.photos.map((photo) => (
              <div
                key={photo.id}
                className="h-28 w-40 shrink-0 overflow-hidden rounded-xl bg-muted"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={`Foto de ${establishment.name}`}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {mapsUrl && fullAddress ? (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden rounded-2xl border border-border bg-muted/40"
          aria-label={`Abrir mapa: ${fullAddress}`}
        >
          <div className="flex h-36 flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground">
            <MapPin className="h-8 w-8 text-primary/70" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">{establishment.addressSummary}</p>
            {establishment.lat != null && establishment.lng != null ? (
              <p className="text-xs text-muted-foreground">
                {establishment.lat.toFixed(4)}, {establishment.lng.toFixed(4)}
              </p>
            ) : null}
            <span className="text-xs font-semibold text-primary">Toque para abrir no Google Maps</span>
          </div>
        </a>
      ) : null}
    </div>
  );
}
