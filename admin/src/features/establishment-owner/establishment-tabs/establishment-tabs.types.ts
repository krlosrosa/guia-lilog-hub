export const ESTABLISHMENT_TAB_GROUPS = [
  {
    id: 'identity',
    label: 'Identidade',
    shortLabel: 'Identidade',
    panelId: 'panel-identidade',
    tabId: 'tab-identidade',
  },
  {
    id: 'media',
    label: 'Mídia',
    shortLabel: 'Mídia',
    panelId: 'panel-midia',
    tabId: 'tab-midia',
  },
  {
    id: 'profile',
    label: 'Perfil do Negócio',
    shortLabel: 'Perfil',
    panelId: 'panel-perfil',
    tabId: 'tab-perfil',
  },
  {
    id: 'hours',
    label: 'Horário',
    shortLabel: 'Horário',
    panelId: 'panel-horario',
    tabId: 'tab-horario',
  },
  {
    id: 'contact',
    label: 'Contato',
    shortLabel: 'Contato',
    panelId: 'panel-contato',
    tabId: 'tab-contato',
  },
] as const;

export type EstablishmentTabGroupId =
  (typeof ESTABLISHMENT_TAB_GROUPS)[number]['id'];

export type TabDotStatus = 'done' | 'pending' | 'optional';

export type TabPillVariant = 'active' | 'idle' | 'done';

export const ESTABLISHMENT_TAB_GROUP_META: Record<
  EstablishmentTabGroupId,
  { title: string; description: string }
> = {
  identity: {
    title: 'Identidade',
    description:
      'Nome, endereço na web e descrição que aparecem na página do seu negócio.',
  },
  media: {
    title: 'Mídia',
    description:
      'Foto de capa, logo e galeria para destacar visualmente o estabelecimento.',
  },
  profile: {
    title: 'Perfil do negócio',
    description:
      'Categoria, endereço completo e localização no mapa para clientes te encontrarem.',
  },
  hours: {
    title: 'Horário',
    description:
      'Informe quando seu negócio abre — ajuda clientes a saberem se você está atendendo.',
  },
  contact: {
    title: 'Contato',
    description:
      'Telefone, WhatsApp, e-mail e redes para clientes entrarem em contato.',
  },
};
