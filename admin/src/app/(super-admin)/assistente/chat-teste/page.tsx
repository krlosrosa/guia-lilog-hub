import { listCities } from '~/actions/cities.actions';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { GuideAssistantTestChat } from '~/features/guide-assistant/components/guide-assistant-test-chat';
import type { GuideAssistantCityOption } from '~/features/guide-assistant/guide-assistant.types';

export default async function GuideAssistantChatTestPage() {
  const citiesResult = await listCities({
    page: 1,
    limit: 100,
    isActive: true,
  });

  const cities: GuideAssistantCityOption[] = citiesResult.data.map((city) => ({
    id: city.id,
    name: city.name,
    stateCode: city.stateCode,
    slug: city.slug,
  }));

  return (
    <div className="admin-page-enter space-y-8">
      <AdminPageHeader
        title="Chat de teste"
        description="Simula o canal local — resposta idêntica ao cliente final, com painel de debug para calibrar a busca semântica."
        eyebrow="Assistente"
      />

      <GuideAssistantTestChat cities={cities} />
    </div>
  );
}
