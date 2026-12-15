import { Inject, Injectable } from '@nestjs/common';
import type { Transaction } from 'kysely';
import { queueTemperatureConfig } from './queue-temperature-config.js';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, assertVersion, type ApiRequest } from '../../../../libs/api/errors.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import type { CreateTemperatureConfigDto } from './temperature-configs.dto.js';

type Principal = NonNullable<ApiRequest['principal']>;

@Injectable()
export class TemperatureConfigsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  private async scopedTrip(tx: Transaction<DB>, principal: Principal, id: string) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('NOT_FOUND');
    let query = tx.selectFrom('trips').selectAll().where('id', '=', id);
    if (principal.roleCode === 'driver') query = query.where('driver_id', '=', principal.userId);
    const trip = await query.executeTakeFirst();
    if (!trip) throw new ApiError('NOT_FOUND');
    return trip;
  }

  async create(principal: Principal, id: string, body: CreateTemperatureConfigDto) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    if (!Number.isFinite(body.target_min) || !Number.isFinite(body.target_max) || body.target_min < -25 || body.target_max > 26 ||
        body.target_max - body.target_min < 2 || !Number.isInteger(body.target_min * 2) || !Number.isInteger(body.target_max * 2)) {
      throw new ApiError('VALIDATION_FAILED');
    }
    return asService(this.db, async tx => {
      // Parent -> device -> trip also permits ingest's trip FK check to finish.
      const scope = await tx.selectFrom('trips').select(['shipment_id', 'device_id']).where('id', '=', id).executeTakeFirst();
      if (!scope) throw new ApiError('NOT_FOUND');
      const shipment = await tx.selectFrom('shipments').select('id').where('id', '=', scope.shipment_id)
        .where('deleted_at', 'is', null).forUpdate().executeTakeFirst();
      const device = await tx.selectFrom('devices').selectAll().where('id', '=', scope.device_id).forUpdate().executeTakeFirstOrThrow();
      const trip = await tx.selectFrom('trips').selectAll().where('id', '=', id).forUpdate().executeTakeFirst();
      if (!shipment || !trip) throw new ApiError('NOT_FOUND');
      if (!['scheduled', 'in_transit'].includes(trip.status)) throw new ApiError('UNPROCESSABLE');
      assertVersion(trip, body.version);
      const { config, commandId } = await queueTemperatureConfig(tx, principal.userId, device, trip.id, body);
      // Deliberate 2.5 policy: validate, but DO NOT increment trips.version.
      // Two concurrent requests with the same trip version may both succeed;
      // the device lock gives distinct numbers and the later config supersedes.
      return { ...config, command_id: commandId };
    });
  }

  async list(principal: Principal, id: string) {
    return asService(this.db, async tx => {
      await this.scopedTrip(tx, principal, id);
      return tx.selectFrom('temperature_config_versions').selectAll().where('trip_id', '=', id).orderBy('config_version_no').execute();
    });
  }

  async command(principal: Principal, id: string) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('NOT_FOUND');
    return asService(this.db, async tx => {
      let query = tx.selectFrom('device_commands as c').leftJoin('trips as t', 't.id', 'c.trip_id')
        .select(['c.id', 'c.command_id', 'c.device_id', 'c.trip_id', 'c.type', 'c.status', 'c.failure_reason', 'c.issued_at', 'c.expires_at'])
        .where('c.command_id', '=', id);
      if (principal.roleCode === 'driver') query = query.where('t.driver_id', '=', principal.userId);
      const command = await query.executeTakeFirst();
      if (!command) throw new ApiError('NOT_FOUND');
      const { id: internalId, ...response } = command;
      const acks = await tx.selectFrom('device_command_acks').select(['ack_id', 'result', 'reason', 'retry_after_seconds', 'received_at'])
        .where('command_id', '=', internalId).orderBy('received_at').orderBy('id').execute();
      return { ...response, acks };
    });
  }
}
