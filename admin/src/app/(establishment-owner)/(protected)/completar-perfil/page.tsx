import Link from 'next/link';

import {
  countOwnerEstablishments,
  getEstablishmentOwnerMe,
} from '~/actions/establishment-owner.actions';
import { CompleteProfileForm } from '~/features/establishment-owner/complete-profile-form';
import { assertOwnerJourneyAccess } from '~/features/establishment-owner/owner-journey-guard.server';
import { getFirstName } from '~/features/establishment-owner/owner.helpers';
import {
  OwnerJourneyHeader,
  OwnerStepPanel,
} from '~/features/establishment-owner/owner-step-layout';
import {
  fetchPublicCities,
  getResolvedCityContextId,
} from '~/lib/city-context';

async function resolveCityLabel(): Promise<string> {
  const cityId = await getResolvedCityContextId();
  if (!cityId) {
    return 'sua cidade';
  }

  const cities = await fetchPublicCities();
  const city = cities.find((item) => item.id === cityId);
  if (!city) {
    return 'sua cidade';
  }

  return city.name;
}

export default async function CompletarPerfilPage() {
  await assertOwnerJourneyAccess('/completar-perfil');

  const [profile, establishmentsTotal, cityName] = await Promise.all([
    getEstablishmentOwnerMe(),
    countOwnerEstablishments(),
    resolveCityLabel(),
  ]);

  const firstName = getFirstName(profile.name);

  return (
    <div className="dashboard-enter mx-auto max-w-xl space-y-6">
      <OwnerJourneyHeader
        step={1}
        totalSteps={2}
        stepLabels={['Seu perfil', 'Primeiro negócio']}
        title={`Quase lá, ${firstName}!`}
        description={`Precisamos do seu WhatsApp para contato sobre seus estabelecimentos em ${cityName}.`}
      />

      <OwnerStepPanel>
        <CompleteProfileForm
          profile={profile}
          establishmentsTotal={establishmentsTotal}
        />
      </OwnerStepPanel>

      <p className="text-center text-sm">
        <Link
          href="/entrar"
          className="text-muted-foreground underline-offset-2 hover:underline"
        >
          ← Voltar ao login
        </Link>
      </p>
    </div>
  );
}
