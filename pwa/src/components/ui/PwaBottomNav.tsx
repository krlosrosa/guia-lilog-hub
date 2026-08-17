import Link from 'next/link';

import { cn } from '~/lib/utils';

export type PwaNavTab = 'home' | 'cinema' | 'events' | 'news';

const navItems: Array<{
  id: PwaNavTab;
  label: string;
  href: string;
  disabled: boolean;
}> = [
  { id: 'home', label: 'Início', href: '/', disabled: false },
  { id: 'cinema', label: 'Cinema', href: '/cinema', disabled: false },
  { id: 'events', label: 'Eventos', href: '#', disabled: true },
  { id: 'news', label: 'Notícias', href: '#', disabled: true },
];

interface PwaBottomNavProps {
  activeTab?: PwaNavTab;
}

export function PwaBottomNav({ activeTab = 'home' }: PwaBottomNavProps) {
  return (
    <nav
      role="navigation"
      aria-label="Navegação PWA"
      className="shrink-0 border-t border-neutral-200 bg-surface-default pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2"
      data-component="PwaBottomNav"
    >
      <ul className="grid grid-cols-4 gap-1 px-2">
        {navItems.map((item) => {
          const isActive = item.id === activeTab;

          if (item.disabled) {
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled
                  className="flex min-h-11 w-full cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium text-neutral-500 opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
                >
                  <span>{item.label}</span>
                </button>
              </li>
            );
          }

          return (
            <li key={item.id}>
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium transition-colors motion-safe:duration-[var(--duration-fast)] motion-safe:ease-[var(--ease-standard)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-500 hover:bg-neutral-50',
                )}
              >
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
