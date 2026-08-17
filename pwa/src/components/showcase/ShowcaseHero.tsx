interface ShowcaseHeroProps {
  cityName: string;
  totalEstablishments: number;
}

export function ShowcaseHero({
  cityName,
  totalEstablishments,
}: ShowcaseHeroProps) {
  return (
    <section
      className="rounded-2xl bg-neutral-900 px-4 py-5 text-white shadow-sm"
      data-component="ShowcaseHero"
      aria-label={`Vitrine de ${cityName}`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
        Vitrine da cidade
      </p>
      <h2 className="mt-1 text-lg font-semibold">{cityName}</h2>
      <p className="mt-2 text-sm text-neutral-300">
        {totalEstablishments === 0
          ? 'Nenhum estabelecimento disponível no momento.'
          : `${totalEstablishments} estabelecimento${totalEstablishments === 1 ? '' : 's'} para explorar`}
      </p>
    </section>
  );
}
