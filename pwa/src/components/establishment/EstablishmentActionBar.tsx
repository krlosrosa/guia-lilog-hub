'use client';

import { MapPin, MessageCircle, Phone } from 'lucide-react';

import {
  buildMapsUrl,
  normalizePhoneHref,
  normalizeWhatsAppHref,
} from '~/lib/establishment-display';
import type { PublicEstablishmentDetailDto } from '~/lib/establishments';
import { cn } from '~/lib/utils';

interface EstablishmentActionBarProps {
  establishment: PublicEstablishmentDetailDto;
  className?: string;
}

export function EstablishmentActionBar({
  establishment,
  className,
}: EstablishmentActionBarProps) {
  const phoneHref = normalizePhoneHref(establishment.phone);
  const whatsappHref = normalizeWhatsAppHref(establishment.whatsapp);
  const mapsUrl = buildMapsUrl({
    lat: establishment.lat,
    lng: establishment.lng,
    addressSummary: establishment.addressSummary,
  });

  const actions = [
    whatsappHref
      ? {
          key: 'whatsapp',
          href: whatsappHref,
          label: 'WhatsApp',
          icon: MessageCircle,
          external: true,
          primary: true,
        }
      : null,
    phoneHref
      ? {
          key: 'phone',
          href: phoneHref,
          label: 'Ligar',
          icon: Phone,
          external: false,
          primary: !whatsappHref,
        }
      : null,
    mapsUrl
      ? {
          key: 'maps',
          href: mapsUrl,
          label: 'Como chegar',
          icon: MapPin,
          external: true,
          primary: !whatsappHref && !phoneHref,
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    href: string;
    label: string;
    icon: typeof Phone;
    external: boolean;
    primary: boolean;
  }>;

  if (actions.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        'safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-card/95 px-4 py-3 backdrop-blur-lg',
        className,
      )}
      data-component="EstablishmentActionBar"
    >
      <div className="mx-auto flex max-w-md gap-2">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <a
              key={action.key}
              href={action.href}
              target={action.external ? '_blank' : undefined}
              rel={action.external ? 'noopener noreferrer' : undefined}
              className={cn(
                'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-transform active:scale-[0.98]',
                action.primary
                  ? 'bg-primary text-primary-foreground shadow-md'
                  : 'bg-secondary text-secondary-foreground',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {action.label}
            </a>
          );
        })}
      </div>
    </div>
  );
}
