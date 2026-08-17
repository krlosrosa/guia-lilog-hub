import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Public } from '~/core/decorators/public.decorator';
import type { AsaasWebhookBody } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { IngestAsaasWebhookUseCase } from '~/modules/billing/application/use-cases/ingest-asaas-webhook/ingest-asaas-webhook.use-case';
import { AsaasWebhookGuard } from '~/modules/billing/infra/guards/asaas-webhook.guard';

@ApiTags('billing')
@Controller('v1/billing/webhooks')
export class AsaasWebhookController {
  constructor(
    private readonly ingestAsaasWebhookUseCase: IngestAsaasWebhookUseCase,
  ) {}

  @Public()
  @UseGuards(AsaasWebhookGuard)
  @Post('asaas')
  @HttpCode(200)
  ingest(@Body() body: AsaasWebhookBody) {
    return this.ingestAsaasWebhookUseCase.execute({ body });
  }
}
