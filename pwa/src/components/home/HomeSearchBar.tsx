'use client';

import { Search } from 'lucide-react';

export function HomeSearchBar() {
  return (
    <button
      type="button"
      aria-label="Buscar empresas e serviços"
      className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 text-left text-muted-foreground shadow-sm transition-shadow hover:shadow-md"
    >
      <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="text-sm">Buscar empresas, serviços...</span>
    </button>
  );
}
