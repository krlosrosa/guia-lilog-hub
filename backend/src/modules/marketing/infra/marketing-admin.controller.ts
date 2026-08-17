import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { RequireRoles } from '~/core/decorators/require-roles.decorator';
import {
  ListAllAgentsUseCase,
  PublishAgentVersionUseCase,
  ReorderAgentsUseCase,
  ToggleAgentStatusUseCase,
  UpsertAgentUseCase,
  UpsertGlobalInstructionsUseCase,
} from '~/modules/marketing/application/admin-marketing.use-cases';
import {
  PublishAgentVersionBodyDto,
  ReorderAgentsBodyDto,
  ToggleAgentStatusBodyDto,
  UpsertAgentBodyDto,
  UpsertGlobalInstructionsBodyDto,
} from '~/modules/marketing/infra/marketing-admin.dto';

@ApiTags('marketing-admin')
@ApiBearerAuth()
@RequireRoles('SUPER_ADMIN')
@Controller('v1/admin/marketing')
export class MarketingAdminController {
  constructor(
    private readonly listAllAgentsUseCase: ListAllAgentsUseCase,
    private readonly upsertAgentUseCase: UpsertAgentUseCase,
    private readonly toggleAgentStatusUseCase: ToggleAgentStatusUseCase,
    private readonly reorderAgentsUseCase: ReorderAgentsUseCase,
    private readonly publishAgentVersionUseCase: PublishAgentVersionUseCase,
    private readonly upsertGlobalInstructionsUseCase: UpsertGlobalInstructionsUseCase,
  ) {}

  @Get('agents')
  async listAgents() {
    const result = await this.listAllAgentsUseCase.execute();
    return { agents: result.agents };
  }

  @Post('agents')
  async createAgent(@Body() body: UpsertAgentBodyDto) {
    const result = await this.upsertAgentUseCase.execute(body);
    return { agent: result.agent };
  }

  @Put('agents/:id')
  async updateAgent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpsertAgentBodyDto,
  ) {
    const result = await this.upsertAgentUseCase.execute({ ...body, id });
    return { agent: result.agent };
  }

  @Patch('agents/:id/status')
  async toggleAgentStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ToggleAgentStatusBodyDto,
  ) {
    await this.toggleAgentStatusUseCase.execute({
      id,
      isActive: body.isActive,
    });
    return { success: true };
  }

  @Put('agents/reorder')
  async reorderAgents(@Body() body: ReorderAgentsBodyDto) {
    await this.reorderAgentsUseCase.execute({ items: body.items });
    return { success: true };
  }

  @Put('agent-versions')
  async publishAgentVersion(@Body() body: PublishAgentVersionBodyDto) {
    const result = await this.publishAgentVersionUseCase.execute(body);

    if (!result.success) {
      throw new NotFoundException({ reason: result.reason });
    }

    return result;
  }

  @Put('global-instructions')
  async upsertGlobalInstructions(
    @Body() body: UpsertGlobalInstructionsBodyDto,
  ) {
    const result = await this.upsertGlobalInstructionsUseCase.execute(body);
    return result;
  }
}
