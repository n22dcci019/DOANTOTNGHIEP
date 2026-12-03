import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { RequirePermission } from '../../../../libs/api/auth.js';
import type { ApiRequest } from '../../../../libs/api/errors.js';
import { Idempotent } from '../../../../libs/api/idempotency.js';
import { DatabaseModule } from '../../../../libs/database/database.module.js';
import { CreateRelayCommandDto } from './relay-commands.dto.js';
import { RelayCommandsService } from './relay-commands.service.js';

@Controller('trips/:id/commands')
class RelayCommandsController {
  constructor(private readonly relay: RelayCommandsService) {}
  @Post() @HttpCode(202) @RequirePermission('relay.control') @Idempotent()
  create(@Req() req: ApiRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() body: CreateRelayCommandDto) {
    return this.relay.create(req.principal!, id, body);
  }
  @Get() @RequirePermission('trips.read')
  list(@Req() req: ApiRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.relay.list(req.principal!, id); }
}

@Module({ imports: [DatabaseModule], controllers: [RelayCommandsController], providers: [RelayCommandsService] })
export class RelayCommandsModule {}
