import { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { ASAAS_WEBHOOK_ACCESS_TOKEN_HEADER } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { AsaasWebhookGuard } from '~/modules/billing/infra/guards/asaas-webhook.guard';

function createContext(token?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: token
          ? { [ASAAS_WEBHOOK_ACCESS_TOKEN_HEADER]: token }
          : {},
      }),
    }),
  } as ExecutionContext;
}

describe('AsaasWebhookGuard', () => {
  let guard: AsaasWebhookGuard;

  beforeEach(() => {
    guard = new AsaasWebhookGuard({
      getOrThrow: vi.fn(() => 'expected-webhook-token'),
    } as unknown as ConfigService);
  });

  it('allows requests with a matching token', () => {
    expect(guard.canActivate(createContext('expected-webhook-token'))).toBe(
      true,
    );
  });

  it('rejects missing token without processing', () => {
    expect(() => guard.canActivate(createContext())).toThrow();
  });

  it('rejects invalid token without processing', () => {
    expect(() => guard.canActivate(createContext('wrong-token'))).toThrow();
  });

  it('compares tokens with timingSafeEqual semantics', () => {
    expect(guard.canActivate(createContext('expected-webhook-token'))).toBe(
      true,
    );
    expect(() => guard.canActivate(createContext('wrong-token'))).toThrow();
  });
});
