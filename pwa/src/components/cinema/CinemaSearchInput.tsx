'use client';

interface CinemaSearchInputProps {
  value: string;
  onChange: (value: string) => void;
}

export function CinemaSearchInput({ value, onChange }: CinemaSearchInputProps) {
  return (
    <div data-component="CinemaSearchInput" className="relative">
      <label htmlFor="cinema-search" className="sr-only">
        Buscar filme por título
      </label>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        fill="none"
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="8.5" cy="8.5" r="5.25" />
        <path d="m13.5 13.5 3 3" />
      </svg>
      <input
        id="cinema-search"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Buscar filme…"
        className="min-h-11 w-full rounded-2xl border border-neutral-200/80 bg-neutral-50/80 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-neutral-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
      />
    </div>
  );
}
