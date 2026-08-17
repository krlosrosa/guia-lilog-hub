'use client';

import { categories } from '~/lib/home-mock-data';

export function HomeCategoryGrid() {
  return (
    <section className="space-y-3">
      <h2 className="px-4 font-display text-lg font-bold text-foreground">Categorias</h2>

      <div className="-mx-4 overflow-x-auto px-4 scrollbar-hide">
        <ul className="flex w-max gap-2.5 pb-1">
          {categories.map((category) => {
            const Icon = category.icon;

            return (
              <li key={category.id} className="shrink-0">
                <button
                  type="button"
                  aria-label={`Ver estabelecimentos de ${category.name}`}
                  className="flex w-[76px] touch-manipulation flex-col items-center gap-2 px-2 py-1 transition-transform active:scale-95 active:opacity-80"
                >
                  <div
                    className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl"
                    style={{ backgroundColor: `${category.color}1a` }}
                  >
                    <Icon
                      className="h-[24px] w-[24px]"
                      style={{ color: category.color }}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="w-full text-center text-[11px] font-medium leading-snug text-foreground">
                    {category.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
