import { getBrandProfile } from '~/actions/marketing-campaigns.actions';
import { BrandProfileForm } from '~/components/features/marketing-campaigns/brand-profile-form';

export default async function CampanhasPerfilMarcaPage() {
  const profile = await getBrandProfile();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Perfil de marca</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Defina a paleta e o nome da marca usados na geração de conteúdo com IA.
        </p>
      </div>
      <BrandProfileForm initialProfile={profile} />
    </div>
  );
}
