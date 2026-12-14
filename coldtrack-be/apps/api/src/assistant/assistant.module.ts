import { Body, Controller, Get, HttpCode, Module, Post, Req } from '@nestjs/common';
import { RequirePermission } from '../../../../libs/api/auth.js';
import type { ApiRequest } from '../../../../libs/api/errors.js';
import { DatabaseModule } from '../../../../libs/database/database.module.js';
import { VoiceQueryDto } from './assistant.dto.js';
import { AssistantService } from './assistant.service.js';

@Controller('assistant')
class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Get('my-summary')
  @RequirePermission('profiles.read')
  mySummary(@Req() req: ApiRequest) {
    return this.assistant.getMySummary(req.principal!);
  }

  @Post('voice-query')
  @HttpCode(200)
  @RequirePermission('profiles.read')
  voiceQuery(@Req() req: ApiRequest, @Body() body: VoiceQueryDto) {
    return this.assistant.handleVoiceQuery(req.principal!, body);
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
