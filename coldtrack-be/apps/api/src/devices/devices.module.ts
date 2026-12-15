import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { RequirePermission } from '../../../../libs/api/auth.js';
import type { ApiRequest } from '../../../../libs/api/errors.js';
import { Idempotent } from '../../../../libs/api/idempotency.js';
import { DatabaseModule } from '../../../../libs/database/database.module.js';
import { DeviceRelayCommandDto, DevicesQueryDto, DeviceTelemetryQueryDto, DeviceTemperatureConfigDto } from './devices.dto.js';
import { NetworkService } from './network.service.js';
import { DispatchCallService } from './dispatch-call.service.js';
import { DevicesService } from './devices.service.js';

@Controller('devices')
class DevicesController {
  constructor(
    private readonly devices: DevicesService,
    private readonly network: NetworkService,
    private readonly dispatch: DispatchCallService,
  ) {}

  @Post(':id/dispatch-call')
  @HttpCode(202)
  @RequirePermission('devices.manage')
  @Idempotent()
  callDispatcher(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.dispatch.start(req.principal!, id);
  }

  @Get(':id/dispatch-call')
  @RequirePermission('devices.manage')
  dispatchStatus(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.dispatch.latest(req.principal!, id);
  }

  @Get(':id/network')
  @RequirePermission('devices.read')
  networkState(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.network.read(req.principal!, id);
  }

  @Post(':id/network-commands')
  @HttpCode(202)
  @RequirePermission('devices.manage')
  @Idempotent()
  networkCommand(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.network.enqueue(req.principal!, id, body);
  }

  @Get()
  @RequirePermission('devices.read')
  list(@Req() req: ApiRequest, @Query() query: DevicesQueryDto) {
    return this.devices.list(req.principal!, query);
  }

  @Get(':id/latest-state')
  @RequirePermission('telemetry.read')
  latestState(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.devices.getLatestState(req.principal!, id);
  }

  @Get(':id/telemetry')
  @RequirePermission('telemetry.read')
  telemetry(
    @Req() req: ApiRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DeviceTelemetryQueryDto,
  ) {
    return this.devices.getTelemetry(req.principal!, id, query);
  }

  @Post(':id/relay-commands')
  @HttpCode(202)
  @RequirePermission('relay.control')
  @Idempotent()
  createRelayCommand(
    @Req() req: ApiRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DeviceRelayCommandDto,
  ) {
    return this.devices.createRelayCommand(req.principal!, id, body);
  }

  @Get(':id/relay-commands')
  @RequirePermission('devices.read')
  listRelayCommands(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.devices.listRelayCommands(req.principal!, id);
  }

  @Post(':id/temperature-configs')
  @HttpCode(202)
  @RequirePermission('temperature_configs.create')
  @Idempotent()
  createTemperatureConfig(
    @Req() req: ApiRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DeviceTemperatureConfigDto,
  ) {
    return this.devices.createTemperatureConfig(req.principal!, id, body);
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [DevicesController],
  providers: [DevicesService, NetworkService, DispatchCallService],
})
export class DevicesModule {}
