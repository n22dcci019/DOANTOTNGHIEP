import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { RequirePermission } from '../../../../libs/api/auth.js';
import type { ApiRequest } from '../../../../libs/api/errors.js';
import { Idempotent } from '../../../../libs/api/idempotency.js';
import { DatabaseModule } from '../../../../libs/database/database.module.js';
import {
  AuditLogsQueryDto,
  CreateAccountDto,
  UpdateNotificationPreferencesDto,
  UpdateProfileDto,
  UpdateTemperatureThresholdsDto,
} from './accounts.dto.js';
import { AccountsService } from './accounts.service.js';

@Controller()
class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Get('me') @RequirePermission('profiles.read')
  me(@Req() req: ApiRequest) {
    return this.accounts.getMe(req.principal!.userId);
  }

  @Patch('me') @RequirePermission('profiles.update') @Idempotent()
  update(@Req() req: ApiRequest, @Body() body: UpdateProfileDto) {
    return this.accounts.updateProfile(req.principal!.userId, body);
  }

  @Post('accounts') @RequirePermission('account.manage') @Idempotent()
  create(@Req() req: ApiRequest, @Body() body: CreateAccountDto) {
    return this.accounts.createAccount(req.principal!.roleCode, body);
  }

  @Post('accounts/:userId/suspend') @HttpCode(200) @RequirePermission('account.manage') @Idempotent()
  suspend(@Req() req: ApiRequest, @Param('userId', new ParseUUIDPipe()) id: string) {
    return this.accounts.setStatus(req.principal!.userId, id, 'suspended');
  }

  @Post('accounts/:userId/activate') @HttpCode(200) @RequirePermission('account.manage') @Idempotent()
  activate(@Req() req: ApiRequest, @Param('userId', new ParseUUIDPipe()) id: string) {
    return this.accounts.setStatus(req.principal!.userId, id, 'active');
  }

  @Get('drivers') @RequirePermission('account.manage')
  drivers(@Req() req: ApiRequest) {
    return this.accounts.listDrivers(req.principal!.roleCode);
  }

  @Get('audit-logs') @RequirePermission('account.manage')
  auditLogs(@Req() req: ApiRequest, @Query() query: AuditLogsQueryDto) {
    return this.accounts.listAuditLogs(req.principal!.roleCode, query);
  }

  @Get('me/notifications') @RequirePermission('profiles.read')
  getNotifications(@Req() req: ApiRequest) {
    return this.accounts.getNotificationPreferences(req.principal!.userId);
  }

  @Patch('me/notifications') @RequirePermission('profiles.update') @Idempotent()
  updateNotifications(@Req() req: ApiRequest, @Body() body: UpdateNotificationPreferencesDto) {
    return this.accounts.updateNotificationPreferences(req.principal!.userId, body);
  }

  @Get('settings/temperature-thresholds') @RequirePermission('profiles.read')
  getTemperatureThresholds() {
    return this.accounts.getTemperatureThresholds();
  }

  @Patch('settings/temperature-thresholds') @RequirePermission('account.manage') @Idempotent()
  updateTemperatureThresholds(@Req() req: ApiRequest, @Body() body: UpdateTemperatureThresholdsDto) {
    return this.accounts.updateTemperatureThresholds(req.principal!.userId, req.principal!.roleCode, body);
  }
}

@Module({ imports: [DatabaseModule], controllers: [AccountsController], providers: [AccountsService] })
export class AccountsModule {}
