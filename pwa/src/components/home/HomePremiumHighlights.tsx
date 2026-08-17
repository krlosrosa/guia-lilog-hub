'use client';

import { Phone, MessageCircle, Star, Crown } from 'lucide-react';

import { getPremiumBusinesses } from '~/lib/home-mock-data';

export function HomePremiumHighlights() {
  const premiums = getPremiumBusinesses();

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 px-4">
        <Crown className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-foreground">Destaques Premium</h2>
      </div>
      <div className="flex gap-4 overflow-x-auto px-4 scrollbar-hide">
        {premiums.map((business) => (
          <div
            key={business.id}
            className="w-[300px] shrink-0 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10 shadow-md"
          >
            <button type="button" className="block w-full text-left">
              <div className="relative h-36 bg-muted">
                <img
                  src={business.logo}
                  alt={business.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
                  <Crown className="h-3 w-3" aria-hidden="true" />
                  Premium
                </div>
              </div>
              <div className="space-y-2 p-4">
                <h3 className="font-display text-base font-bold text-foreground">
                  {business.name}
                </h3>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {business.shortDescription}
                </p>
                <div className="flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-accent text-accent" aria-hidden="true" />
                  <span className="text-xs font-semibold text-foreground">{business.rating}</span>
                  <span className="text-[10px] text-muted-foreground">
                    ({business.reviewCount})
                  </span>
                </div>
              </div>
            </button>
            <div className="flex border-t border-primary/10">
              <a
                href={`https://wa.me/${business.whatsapp}`}
                className="flex flex-1 items-center justify-center gap-1.5 py-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/5"
                onClick={(event) => event.stopPropagation()}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                WhatsApp
              </a>
              <div className="w-px bg-primary/10" />
              <a
                href={`tel:${business.phone}`}
                className="flex flex-1 items-center justify-center gap-1.5 py-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/5"
                onClick={(event) => event.stopPropagation()}
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Ligar
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
