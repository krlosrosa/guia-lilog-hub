import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import { BackfillSemanticIndexUseCase } from '~/modules/discovery/application/backfill-semantic-index.use-case';
import { GetIndexStatusUseCase } from '~/modules/discovery/application/get-index-status.use-case';
import { SearchEstablishmentsUseCase } from '~/modules/discovery/application/search-establishments.use-case';
import {
  BackfillSemanticIndexBodyDto,
  SearchEstablishmentsBodyDto,
} from '~/modules/discovery/infra/discovery.dto';

@ApiTags('discovery-admin')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/admin/discovery')
export class DiscoveryAdminController {
  constructor(
    private readonly backfillSemanticIndexUseCase: BackfillSemanticIndexUseCase,
    private readonly getIndexStatusUseCase: GetIndexStatusUseCase,
    private readonly searchEstablishmentsUseCase: SearchEstablishmentsUseCase,
  ) {}

  @Post('index/backfill')
  @HttpCode(HttpStatus.ACCEPTED)
  backfill(@Body() body: BackfillSemanticIndexBodyDto) {
    return this.backfillSemanticIndexUseCase.execute({
      onlyPending: body.onlyPending ?? true,
    });
  }

  @Get('index/status')
  status() {
    return this.getIndexStatusUseCase.execute();
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(@Body() body: SearchEstablishmentsBodyDto) {
    return this.searchEstablishmentsUseCase.execute(body);
  }
}
