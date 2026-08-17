export const CANCELLATION_REASON_OPTIONS = [
  'Preço acima do esperado',
  'Poucos resultados ou clientes',
  'Encerrei o negócio',
  'Mudei de cidade',
  'Problemas com o produto',
  'Outro',
] as const;

export type CancellationReasonOption =
  (typeof CANCELLATION_REASON_OPTIONS)[number];

export type CancelSubscriptionInput = {
  subscriptionId: string;
  reason?: string;
  notes?: string;
};

export type CancelSubscriptionResultDto = {
  subscription: {
    id: string;
    status: string;
    paidUntil: string | null;
  };
  canceledModuleSubscriptionIds: string[];
};
