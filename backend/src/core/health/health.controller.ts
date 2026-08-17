import { Controller, Get } from '@nestjs/common';

import { Public } from '~/core/decorators/public.decorator';

import { HealthLiveResponse, HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get('live')
  async live(): Promise<HealthLiveResponse> {
    return this.healthService.checkLive();
  }
}
