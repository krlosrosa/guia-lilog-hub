import { timingSafeEqual } from 'node:crypto';

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { ASAAS_WEBHOOK_ACCESS_TOKEN_HEADER } from '~/modules/billing/application/gateways/asaas-webhook.types';

function safeCompareToken(
  provided: string | undefined,
  expected: string,
): boolean {
  if (!provided) {
    return false;
  }

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

@Injectable()
export class AsaasWebhookGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
    }>();

    const headerValue = request.headers[ASAAS_WEBHOOK_ACCESS_TOKEN_HEADER];
    const providedToken = Array.isArray(headerValue)
      ? headerValue[0]
      : headerValue;
    const expectedToken =
      this.configService.getOrThrow<string>('ASAAS_WEBHOOK_TOKEN');

    if (!safeCompareToken(providedToken, expectedToken)) {
      throw new UnauthorizedException();
    }

    return true;
  }
}
