import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import type { AuthenticatedUser } from '~/core/guards/roles.guard';
import { ApproveExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/approve-extraction-template.use-case';
import { GetCollectionRunUseCase } from '~/modules/cinema-agenda/application/get-collection-run.use-case';
import type { CollectionRunWithProposed } from '~/modules/cinema-agenda/application/get-collection-run.use-case';
import { GetProposedTemplateUseCase } from '~/modules/cinema-agenda/application/get-proposed-template.use-case';
import { GetWeeklyAgendaUseCase } from '~/modules/cinema-agenda/application/get-weekly-agenda.use-case';
import { ListCinemasWeekOverviewUseCase } from '~/modules/cinema-agenda/application/list-cinemas-week-overview.use-case';
import { RegisterCinemaUseCase } from '~/modules/cinema-agenda/application/register-cinema.use-case';
import { RejectExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/reject-extraction-template.use-case';
import { SaveWeeklyAgendaUseCase } from '~/modules/cinema-agenda/application/save-weekly-agenda.use-case';
import { SetAgendaStatusUseCase } from '~/modules/cinema-agenda/application/set-agenda-status.use-case';
import { StartCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/start-cinema-collection.use-case';
import { CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON } from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { mapCinemaAgendaFailure } from '~/modules/cinema-agenda/infra/cinema-agenda-failure.mapper';
import {
  ExtractionTemplateQueryDto,
  GetCollectionRunQueryDto,
  GetWeeklyAgendaQueryDto,
  ListCinemasQueryDto,
  ProposedTemplateActionBodyDto,
  RegisterLinkedCinemaBodyDto,
  RegisterStandaloneCinemaBodyDto,
  SaveWeeklyAgendaBodyDto,
  SetAgendaStatusBodyDto,
  StartCollectionBodyDto,
} from '~/modules/cinema-agenda/infra/cinema-agenda.dto';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';

type RequestWithUser = Request & { user?: AuthenticatedUser };

const COLLECTION_THROTTLE = {
  default: {
    limit: 5,
    ttl: 60_000,
  },
} as const;

@ApiTags('cinema-agenda-franchisee')
@ApiBearerAuth()
@RequireRoles('FRANCHISEE')
@Controller('v1/franchisee/cinema-agenda')
export class CinemaAgendaFranchiseeController {
  constructor(
    private readonly listCinemasWeekOverviewUseCase: ListCinemasWeekOverviewUseCase,
    private readonly registerCinemaUseCase: RegisterCinemaUseCase,
    private readonly getWeeklyAgendaUseCase: GetWeeklyAgendaUseCase,
    private readonly startCinemaCollectionUseCase: StartCinemaCollectionUseCase,
    private readonly getCollectionRunUseCase: GetCollectionRunUseCase,
    private readonly getProposedTemplateUseCase: GetProposedTemplateUseCase,
    private readonly approveExtractionTemplateUseCase: ApproveExtractionTemplateUseCase,
    private readonly rejectExtractionTemplateUseCase: RejectExtractionTemplateUseCase,
    private readonly saveWeeklyAgendaUseCase: SaveWeeklyAgendaUseCase,
    private readonly setAgendaStatusUseCase: SetAgendaStatusUseCase,
  ) {}

  @Get('cinemas')
  @ApiOperation({ summary: 'List cinemas with week overview and quota usage' })
  async listCinemas(
    @Req() request: RequestWithUser,
    @Query() query: ListCinemasQueryDto,
  ) {
    const result = await this.listCinemasWeekOverviewUseCase.execute({
      actor: this.toActor(request),
      cityId: query.cityId,
      weekStart: query.weekStart,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return {
      cinemas: result.cinemas,
      quotaUsed: result.quotaUsed,
      quotaLimit: result.quotaLimit,
    };
  }

  @Post('cinemas')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a standalone or linked cinema' })
  async registerCinema(
    @Req() request: RequestWithUser,
    @Body() body: RegisterStandaloneCinemaBodyDto | RegisterLinkedCinemaBodyDto,
  ) {
    const actor = this.toActor(request);
    const result =
      'establishmentId' in body && body.establishmentId
        ? await this.registerCinemaUseCase.execute({
            actor,
            cityId: body.cityId,
            establishmentId: body.establishmentId,
            programmingUrl: body.programmingUrl,
          })
        : await this.registerCinemaUseCase.execute({
            actor,
            cityId: body.cityId,
            name: (body as RegisterStandaloneCinemaBodyDto).name,
            addressLine: (body as RegisterStandaloneCinemaBodyDto).addressLine,
            programmingUrl: (body as RegisterStandaloneCinemaBodyDto)
              .programmingUrl,
          });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return { cinema: result.cinema };
  }

  @Get('cinemas/:cinemaId/agendas')
  @ApiOperation({ summary: 'Get weekly agenda for a cinema' })
  async getWeeklyAgenda(
    @Req() request: RequestWithUser,
    @Param('cinemaId', ParseUUIDPipe) cinemaId: string,
    @Query() query: GetWeeklyAgendaQueryDto,
  ) {
    const result = await this.getWeeklyAgendaUseCase.execute({
      actor: this.toActor(request),
      cityId: query.cityId,
      cinemaId,
      weekStart: query.weekStart,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return { agenda: result.agenda };
  }

  @Post('cinemas/:cinemaId/collections')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle(COLLECTION_THROTTLE)
  @ApiOperation({ summary: 'Start assisted programming collection' })
  async startCollection(
    @Req() request: RequestWithUser,
    @Param('cinemaId', ParseUUIDPipe) cinemaId: string,
    @Body() body: StartCollectionBodyDto,
  ) {
    const result = await this.startCinemaCollectionUseCase.execute({
      actor: this.toActor(request),
      cityId: body.cityId,
      cinemaId,
      weekStart: body.weekStart,
      sourceUrl: body.sourceUrl,
      forceAi: body.forceAi ?? false,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return { runId: result.runId, status: result.status };
  }

  @Get('collections/:runId')
  @ApiOperation({ summary: 'Poll collection run status and draft payload' })
  async getCollectionRun(
    @Req() request: RequestWithUser,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Query() query: GetCollectionRunQueryDto,
  ) {
    const result = await this.getCollectionRunUseCase.execute({
      actor: this.toActor(request),
      cityId: query.cityId,
      runId,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return this.toCollectionRunResponse(result.run);
  }

  @Get('cinemas/:cinemaId/extraction-template/proposed')
  @ApiOperation({ summary: 'Get proposed extraction template candidate for a cinema' })
  async getProposedTemplate(
    @Req() request: RequestWithUser,
    @Param('cinemaId', ParseUUIDPipe) cinemaId: string,
    @Query() query: ExtractionTemplateQueryDto,
  ) {
    const result = await this.getProposedTemplateUseCase.execute({
      actor: this.toActor(request),
      cityId: query.cityId,
      cinemaId,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    if (!result.proposed) {
      throw mapCinemaAgendaFailure(CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON);
    }

    return { proposed: result.proposed };
  }

  @Post('cinemas/:cinemaId/extraction-template/proposed/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve proposed extraction template for a cinema' })
  async approveProposedTemplate(
    @Req() request: RequestWithUser,
    @Param('cinemaId', ParseUUIDPipe) cinemaId: string,
    @Body() body: ProposedTemplateActionBodyDto,
  ) {
    const result = await this.approveExtractionTemplateUseCase.execute({
      actor: this.toActor(request),
      cityId: body.cityId,
      cinemaId,
      templateId: body.templateId,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return { template: result.template };
  }

  @Post('cinemas/:cinemaId/extraction-template/proposed/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Reject proposed extraction template for a cinema' })
  async rejectProposedTemplate(
    @Req() request: RequestWithUser,
    @Param('cinemaId', ParseUUIDPipe) cinemaId: string,
    @Body() body: ProposedTemplateActionBodyDto,
  ) {
    const result = await this.rejectExtractionTemplateUseCase.execute({
      actor: this.toActor(request),
      cityId: body.cityId,
      cinemaId,
      templateId: body.templateId,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }
  }

  @Put('cinemas/:cinemaId/agendas')
  @ApiOperation({
    summary:
      'Save weekly agenda (fieldSources recalculated server-side; client values ignored)',
  })
  async saveWeeklyAgenda(
    @Req() request: RequestWithUser,
    @Param('cinemaId', ParseUUIDPipe) cinemaId: string,
    @Body() body: SaveWeeklyAgendaBodyDto,
  ) {
    const result = await this.saveWeeklyAgendaUseCase.execute({
      actor: this.toActor(request),
      cityId: body.cityId,
      cinemaId,
      weekStart: body.weekStart,
      films: body.films,
      collectionRunId: body.collectionRunId,
      replaceConfirmed: body.replaceConfirmed,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return { agenda: result.agenda };
  }

  @Patch('agendas/:agendaId/status')
  @ApiOperation({ summary: 'Set agenda status to DRAFT or FINALIZED' })
  async setAgendaStatus(
    @Req() request: RequestWithUser,
    @Param('agendaId', ParseUUIDPipe) agendaId: string,
    @Body() body: SetAgendaStatusBodyDto,
  ) {
    const result = await this.setAgendaStatusUseCase.execute({
      actor: this.toActor(request),
      cityId: body.cityId,
      cinemaId: body.cinemaId,
      agendaId,
      status: body.status,
    });

    if (!result.success) {
      throw mapCinemaAgendaFailure(result.reason);
    }

    return { agenda: result.agenda };
  }

  private toActor(request: RequestWithUser): DiscoveryActor {
    const authUser = request.user;
    if (!authUser?.sub) {
      throw new UnauthorizedException({ reason: 'UNAUTHORIZED' });
    }

    return {
      userId: authUser.sub,
      role: 'FRANCHISEE',
    };
  }

  private toCollectionRunResponse(run: CollectionRunWithProposed) {
    return {
      id: run.id,
      cinemaId: run.cinemaId,
      weekStart: run.weekStart,
      sourceUrl: run.sourceUrl,
      status: run.status,
      failureReason: run.failureReason,
      filmsCount: run.filmsCount,
      sessionsCount: run.sessionsCount,
      extractionLayer: run.extractionLayer,
      templateVersion: run.templateVersion,
      forceAi: run.forceAi,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      proposedTemplate: run.proposedTemplate,
      draft: run.status === 'SUCCEEDED' ? run.payload : null,
    };
  }
}
