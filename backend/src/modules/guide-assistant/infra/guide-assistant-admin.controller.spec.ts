import {
  BadRequestException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { RunTestMessageUseCase } from '~/modules/guide-assistant/application/run-test-message.use-case';
import {
  GUIDE_ASSISTANT_CITY_INACTIVE_REASON,
  GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON,
  GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND_REASON,
  GUIDE_ASSISTANT_RATE_LIMITED_REASON,
  GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON,
} from '~/modules/guide-assistant/domain/guide-assistant-reason-codes';
import { GuideAssistantAdminController } from '~/modules/guide-assistant/infra/guide-assistant-admin.controller';

describe('GuideAssistantAdminController', () => {
  const runTestMessageUseCase = {
    execute: vi.fn(),
  } as unknown as RunTestMessageUseCase;

  const controller = new GuideAssistantAdminController(runTestMessageUseCase);

  it('maps city not found to 404', async () => {
    vi.mocked(runTestMessageUseCase.execute).mockResolvedValue({
      success: false,
      reason: GUIDE_ASSISTANT_CITY_NOT_FOUND_REASON,
    });

    await expect(
      controller.runTest(
        { citySlug: 'missing', message: 'oi' },
        { user: { sub: 'admin', email: 'a@b.com', role: 'SUPER_ADMIN' } },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps inactive city to 400', async () => {
    vi.mocked(runTestMessageUseCase.execute).mockResolvedValue({
      success: false,
      reason: GUIDE_ASSISTANT_CITY_INACTIVE_REASON,
    });

    await expect(
      controller.runTest(
        { citySlug: 'inactive', message: 'oi' },
        { user: { sub: 'admin', email: 'a@b.com', role: 'SUPER_ADMIN' } },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('maps conversation not found to 404', async () => {
    vi.mocked(runTestMessageUseCase.execute).mockResolvedValue({
      success: false,
      reason: GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND_REASON,
    });

    await expect(
      controller.runTest(
        {
          citySlug: 'huga',
          message: 'oi',
          conversationId: '11111111-1111-4111-8111-111111111111',
        },
        { user: { sub: 'admin', email: 'a@b.com', role: 'SUPER_ADMIN' } },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps rate limit to 429', async () => {
    vi.mocked(runTestMessageUseCase.execute).mockResolvedValue({
      success: false,
      reason: GUIDE_ASSISTANT_RATE_LIMITED_REASON,
    });

    await expect(
      controller.runTest(
        { citySlug: 'huga', message: 'oi' },
        { user: { sub: 'admin', email: 'a@b.com', role: 'SUPER_ADMIN' } },
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('maps search unavailable to 503', async () => {
    vi.mocked(runTestMessageUseCase.execute).mockResolvedValue({
      success: false,
      reason: GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON,
    });

    await expect(
      controller.runTest(
        { citySlug: 'huga', message: 'oi' },
        { user: { sub: 'admin', email: 'a@b.com', role: 'SUPER_ADMIN' } },
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
