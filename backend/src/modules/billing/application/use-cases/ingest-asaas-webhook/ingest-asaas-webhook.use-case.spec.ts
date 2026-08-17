import { IngestAsaasWebhookUseCase } from '~/modules/billing/application/use-cases/ingest-asaas-webhook/ingest-asaas-webhook.use-case';

describe('IngestAsaasWebhookUseCase', () => {
  let useCase: IngestAsaasWebhookUseCase;
  let webhookEventRepository: {
    createIfAbsent: ReturnType<typeof vi.fn>;
  };
  let asaasWebhookJobEnqueuer: { enqueue: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    webhookEventRepository = {
      createIfAbsent: vi.fn(),
    };
    asaasWebhookJobEnqueuer = { enqueue: vi.fn() };

    useCase = new IngestAsaasWebhookUseCase(
      webhookEventRepository as never,
      asaasWebhookJobEnqueuer as never,
    );
  });

  it('persists and enqueues a new webhook event', async () => {
    webhookEventRepository.createIfAbsent.mockResolvedValue({
      created: true,
      event: { id: 'evt-db-id' },
    });

    const result = await useCase.execute({
      body: {
        id: 'evt_asaas_001',
        event: 'PAYMENT_CREATED',
        payment: { id: 'pay_001' },
      },
    });

    expect(result).toEqual({ accepted: true, duplicate: false });
    expect(asaasWebhookJobEnqueuer.enqueue).toHaveBeenCalledWith('evt-db-id');
  });

  it('does not enqueue duplicate webhook events', async () => {
    webhookEventRepository.createIfAbsent.mockResolvedValue({
      created: false,
      event: { id: 'evt-db-id' },
    });

    const result = await useCase.execute({
      body: {
        id: 'evt_asaas_001',
        event: 'PAYMENT_CREATED',
        payment: { id: 'pay_001' },
      },
    });

    expect(result).toEqual({ accepted: true, duplicate: true });
    expect(asaasWebhookJobEnqueuer.enqueue).not.toHaveBeenCalled();
  });
});
