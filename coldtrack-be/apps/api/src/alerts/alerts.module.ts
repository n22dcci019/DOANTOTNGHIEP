import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { RequirePermission } from '../../../../libs/api/auth.js';
import { type ApiRequest } from '../../../../libs/api/errors.js';
import { Idempotent } from '../../../../libs/api/idempotency.js';
import { DatabaseModule } from '../../../../libs/database/database.module.js';
import { AlertsQueryDto, AlertVersionDto, NotificationsQueryDto, ReadNotificationDto, ResolveAlertDto } from './alerts.dto.js';
import { AlertsService } from './alerts.service.js';

@Controller('alerts')
class AlertsController {
  constructor(private readonly service: AlertsService) {}

  @Get() @RequirePermission('alerts.read')
  list(@Req() req: ApiRequest, @Query() query: AlertsQueryDto) { return this.service.list(req.principal!, query.status); }

  @Get(':id') @RequirePermission('alerts.read')
  get(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.get(req.principal!, id); }

  @Post(':id/acknowledge') @HttpCode(200) @RequirePermission('alerts.acknowledge') @Idempotent()
  acknowledge(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: AlertVersionDto) {
    return this.service.transition(req.principal!, id, 'acknowledge', body);
  }

  @Post(':id/resolve') @HttpCode(200) @RequirePermission('alerts.resolve') @Idempotent()
  resolve(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ResolveAlertDto) {
    return this.service.transition(req.principal!, id, 'resolve', body);
  }
}

@Controller('notifications')
class NotificationsController {
  constructor(private readonly service: AlertsService) {}

  @Get('active-alerts') @RequirePermission('notifications.read')
  activeAlerts(@Req() req: ApiRequest) {
    return this.service.activeAlerts(req.principal!);
  }

  @Get() @RequirePermission('notifications.read')
  list(@Req() req: ApiRequest, @Query() query: NotificationsQueryDto) { return this.service.notifications(req.principal!, query); }

  @Post(':id/read') @HttpCode(200) @RequirePermission('notifications.mark_read') @Idempotent()
  read(@Req() req: ApiRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ReadNotificationDto) {
    void body; // Keep the empty DTO so unknown body fields are rejected.
    return this.service.read(req.principal!, id);
  }
}

@Module({ imports: [DatabaseModule], controllers: [AlertsController, NotificationsController], providers: [AlertsService] })
export class AlertsModule {}
