import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { sql, type Transaction } from 'kysely';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, type ApiRequest } from '../../../../libs/api/errors.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import { resolveEffectiveConnectionState } from '../../../../libs/device-connection.js';
import { extractDoorSensorInfo } from '../../../../libs/door-sensor.js';
import type { DeviceRelayCommandDto, DevicesQueryDto, DeviceTelemetryQueryDto, DeviceTemperatureConfigDto } from './devices.dto.js';

type Principal = NonNullable<ApiRequest['principal']>;

@Injectable()
export class DevicesService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  private async requireDeviceScope(tx: Transaction<DB>, principal: Principal, deviceId: string) {
    const device = await tx
      .selectFrom('devices')
      .select(['id', 'is_simulated'])
      .where('id', '=', deviceId)
      .executeTakeFirst();
    if (!device) throw new ApiError('NOT_FOUND');

    if (principal.roleCode === 'admin') return device;

    if (principal.roleCode === 'driver') {
      const assigned = await tx.selectFrom('trips')
        .select('id')
        .where('device_id', '=', deviceId)
        .where('driver_id', '=', principal.userId)
        .where('status', 'in', ['scheduled', 'in_transit'])
        .executeTakeFirst();
      if (!assigned) throw new ApiError('NOT_FOUND');
      return device;
    }

    if (principal.roleCode === 'customer') {
      const activeShipment = await tx.selectFrom('trips as t')
        .innerJoin('shipments as s', 's.id', 't.shipment_id')
        .select('t.id')
        .where('t.device_id', '=', deviceId)
        .where('s.customer_id', '=', principal.userId)
        .where('s.deleted_at', 'is', null)
        .where('t.status', 'in', ['scheduled', 'in_transit'])
        .executeTakeFirst();
      if (!activeShipment) throw new ApiError('NOT_FOUND');
      return device;
    }

    throw new ApiError('NOT_FOUND');
  }

  async list(principal: Principal, query: DevicesQueryDto) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');

    return asService(this.db, async tx => {
      let rows = tx.selectFrom('devices as d')
        .leftJoin('vehicles as v', 'v.id', 'd.vehicle_id')
        .leftJoin('device_latest_state as dls', 'dls.device_id', 'd.id')
        .select([
          'd.id',
          'd.device_code',
          'd.is_simulated',
          'd.status',
          'd.vehicle_id',
          'v.plate as vehicle_plate',
          'd.last_seen_at',
          'dls.connection_state',
          'dls.last_received_at',
          'dls.updated_at',
        ]);

      if (query.status !== undefined) {
        rows = rows.where('d.status', '=', query.status);
      }
      if (query.available === true) {
        rows = rows.where('d.vehicle_id', 'is', null);
      } else if (query.available === false) {
        rows = rows.where('d.vehicle_id', 'is not', null);
      }

      const found = await rows.orderBy('d.device_code').orderBy('d.id').execute();
      return found.map(row => ({
        id: row.id,
        device_code: row.device_code,
        is_simulated: row.is_simulated,
        status: row.status,
        vehicle: row.vehicle_id && row.vehicle_plate ? { id: row.vehicle_id, plate: row.vehicle_plate } : null,
        last_seen_at: row.last_seen_at,
        connection_state: resolveEffectiveConnectionState({
          connectionState: row.connection_state,
          lastReceivedAt: row.last_received_at,
          updatedAt: row.updated_at,
          isSimulated: row.is_simulated,
        }),
        last_received_at: row.last_received_at ?? null,
        updated_at: row.updated_at ?? null,
      }));
    });
  }

  private extractSensorTargets(sensorStatus: unknown): { targetMin: number | null; targetMax: number | null } {
    if (!sensorStatus || typeof sensorStatus !== 'object' || Array.isArray(sensorStatus)) {
      return { targetMin: null, targetMax: null };
    }
    const raw = sensorStatus as Record<string, unknown>;
    const min = typeof raw.target_min === 'number' && Number.isFinite(raw.target_min) ? raw.target_min : null;
    const max = typeof raw.target_max === 'number' && Number.isFinite(raw.target_max) ? raw.target_max : null;
    return { targetMin: min, targetMax: max };
  }

  private async getDoorTransitionCounts(tx: Transaction<DB>, deviceId: string, since: Date) {
    const result = await sql<{ door_open_count: number; door_close_count: number }>`
      with ordered as (
        select
          door_open,
          lag(door_open) over (order by coalesce(measured_at_device, received_at) asc, id asc) as prev_door_open
        from public.telemetry_readings
        where device_id = ${deviceId}::uuid
          and door_open is not null
          and received_at >= ${since.toISOString()}::timestamptz
      )
      select
        coalesce(count(*) filter (where prev_door_open = false and door_open = true), 0)::int as door_open_count,
        coalesce(count(*) filter (where prev_door_open = true and door_open = false), 0)::int as door_close_count
      from ordered
    `.execute(tx);
    const row = result.rows[0];
    return {
      door_open_count: Number(row?.door_open_count ?? 0),
      door_close_count: Number(row?.door_close_count ?? 0),
    };
  }

  async getLatestState(principal: Principal, deviceId: string) {
    return asService(this.db, async tx => {
      const device = await this.requireDeviceScope(tx, principal, deviceId);
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const [state, latestAppliedConfig, latestTelemetry, doorCounts] = await Promise.all([
        tx.selectFrom('device_latest_state')
          .select([
            'device_id',
            'temperature_c',
            'humidity_pct',
            'door_open',
            'gps_fix',
            'lat',
            'lng',
            'connection_state',
            'last_received_at',
            'last_fresh_sample_at',
            'relay_state',
            'control_mode',
            'config_version_no',
            'manual_expires_at',
            'updated_at',
          ])
          .where('device_id', '=', deviceId)
          .executeTakeFirst(),
        tx.selectFrom('temperature_config_versions')
          .select(['config_version_no', 'target_min', 'target_max'])
          .where('device_id', '=', deviceId)
          .where('status', '=', 'applied')
          .orderBy('config_version_no', 'desc')
          .limit(1)
          .executeTakeFirst(),
        tx.selectFrom('telemetry_readings')
          .select(['sensor_status'])
          .where('device_id', '=', deviceId)
          .orderBy('received_at', 'desc')
          .orderBy('id', 'desc')
          .limit(1)
          .executeTakeFirst(),
        this.getDoorTransitionCounts(tx, deviceId, since24h),
      ]);

      const sensorTargets = this.extractSensorTargets(latestTelemetry?.sensor_status);
      const doorSensor = extractDoorSensorInfo(latestTelemetry?.sensor_status);
      const target_min = latestAppliedConfig
        ? Number(latestAppliedConfig.target_min)
        : sensorTargets.targetMin;
      const target_max = latestAppliedConfig
        ? Number(latestAppliedConfig.target_max)
        : sensorTargets.targetMax;

      if (!state) {
        return {
          device_id: deviceId,
          temperature_c: null,
          humidity_pct: null,
          door_open: null,
          ...doorCounts,
          ...doorSensor,
          gps_fix: false,
          lat: null,
          lng: null,
          connection_state: null,
          last_received_at: null,
          last_fresh_sample_at: null,
          relay_state: null,
          control_mode: null,
          config_version_no: null,
          target_min,
          target_max,
          manual_expires_at: null,
          updated_at: null,
        };
      }

      return {
        ...state,
        ...doorCounts,
        ...doorSensor,
        target_min,
        target_max,
        connection_state: resolveEffectiveConnectionState({
          connectionState: state.connection_state,
          lastReceivedAt: state.last_received_at,
          updatedAt: state.updated_at,
          isSimulated: device.is_simulated,
        }),
      };
    });
  }

  async getTelemetry(principal: Principal, deviceId: string, query: DeviceTelemetryQueryDto) {
    const now = new Date();
    const toDate = query.to !== undefined ? new Date(query.to) : now;
    const fromDate = query.from !== undefined
      ? new Date(query.from)
      : new Date(toDate.getTime() - 24 * 60 * 60 * 1000);

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || fromDate > toDate) {
      throw new ApiError('VALIDATION_FAILED');
    }

    return asService(this.db, async tx => {
      await this.requireDeviceScope(tx, principal, deviceId);

      const rows = await tx.selectFrom('telemetry_readings')
        .select([
          'id',
          'device_id',
          'trip_id',
          'temperature_c',
          'humidity_pct',
          'door_open',
          'sensor_status',
          'gps_fix',
          'lat',
          'lng',
          'relay_state',
          'control_mode',
          'out_of_range',
          'is_backfill',
          'measured_at_device',
          'received_at',
          'sequence_no',
        ])
        .where('device_id', '=', deviceId)
        .where('received_at', '>=', sql<Date>`${fromDate.toISOString()}::timestamptz`)
        .where('received_at', '<=', sql<Date>`${toDate.toISOString()}::timestamptz`)
        .orderBy('received_at', 'desc')
        .orderBy('id', 'desc')
        .limit(query.limit)
        .execute();

      const items = rows.map(({ sensor_status, ...rest }) => ({
        ...rest,
        ...extractDoorSensorInfo(sensor_status),
      }));

      return {
        items,
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      };
    });
  }

  async createRelayCommand(principal: Principal, deviceId: string, body: DeviceRelayCommandDto) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    if (body.mode === 'auto' && (body.state !== undefined || body.duration_seconds !== undefined)) {
      throw new ApiError('VALIDATION_FAILED');
    }
    if (body.mode === 'manual' && body.state !== 'on' && body.state !== 'off') {
      throw new ApiError('VALIDATION_FAILED');
    }

    try {
      return await asService(this.db, async tx => {
        const device = await tx.selectFrom('devices')
          .select(['id', 'device_code', 'status'])
          .where('id', '=', deviceId)
          .forUpdate()
          .executeTakeFirst();
        if (!device) throw new ApiError('NOT_FOUND');
        if (device.status !== 'active') throw new ApiError('UNPROCESSABLE');

        await tx.updateTable('device_commands')
          .set({ status: 'timed_out', failure_reason: 'expired', updated_at: sql<Date>`clock_timestamp()` })
          .where('device_id', '=', device.id)
          .where('status', 'in', ['queued', 'sent'])
          .where('expires_at', '<', sql<Date>`clock_timestamp()`)
          .execute();

        const pending = await tx.selectFrom('device_commands')
          .select('id')
          .where('device_id', '=', device.id)
          .where('status', 'in', ['queued', 'sent'])
          .executeTakeFirst();
        if (pending) throw new ApiError('CONFLICT');

        const activeTrip = await tx.selectFrom('trips')
          .select('id')
          .where('device_id', '=', device.id)
          .where('status', '=', 'in_transit')
          .orderBy('created_at', 'desc')
          .orderBy('id', 'desc')
          .limit(1)
          .executeTakeFirst();

        const issued = (await sql<{ now: Date }>`select clock_timestamp() as now`.execute(tx)).rows[0].now;
        const expires = new Date(issued.getTime() + 30000);
        const commandId = randomUUID();
        const isManual = body.mode === 'manual';
        const type = isManual ? 'set_relay_manual' : 'set_relay_auto';
        const state = isManual ? body.state! : null;
        const durationSeconds = isManual ? (body.duration_seconds ?? null) : null;
        const payload = isManual
          ? {
              schema_version: 1,
              command_id: commandId,
              type: 'set_relay_manual',
              state,
              duration_seconds: durationSeconds,
              issued_at: issued.toISOString(),
              expires_at: expires.toISOString(),
            }
          : {
              schema_version: 1,
              command_id: commandId,
              type: 'set_relay_auto',
              issued_at: issued.toISOString(),
              expires_at: expires.toISOString(),
            };

        await tx.insertInto('device_commands').values({
          command_id: commandId,
          device_id: device.id,
          trip_id: activeTrip?.id ?? null,
          type,
          state,
          duration_seconds: durationSeconds,
          payload,
          issued_by: principal.userId,
          issued_at: issued,
          expires_at: expires,
          status: 'queued',
        }).execute();

        const outbox = await tx.insertInto('outbox_events').values({
          topic: 'device_command.enqueued',
          payload: { command_id: commandId, device_id: device.id },
          status: 'pending',
        }).returning('id').executeTakeFirstOrThrow();

        await tx.insertInto('audit_logs').values({
          action: 'device_commands.admin_relay_control',
          entity: 'device_commands',
          entity_id: commandId,
          actor_id: principal.userId,
          payload: { device_id: device.id, mode: body.mode, state, duration_seconds: durationSeconds },
          created_at: new Date(),
        }).execute();
        await tx.insertInto('audit_logs').values({
          action: 'outbox_events.create',
          entity: 'outbox_events',
          entity_id: outbox.id,
          actor_id: principal.userId,
          payload: { command_id: commandId },
          created_at: new Date(),
        }).execute();

        return {
          command_id: commandId,
          device_id: device.id,
          type,
          state,
          duration_seconds: durationSeconds,
          status: 'queued',
          issued_at: issued.toISOString(),
          expires_at: expires.toISOString(),
        };
      });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
        throw new ApiError('CONFLICT');
      }
      throw error;
    }
  }

  async listRelayCommands(principal: Principal, deviceId: string) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      const device = await tx.selectFrom('devices').select('id').where('id', '=', deviceId).executeTakeFirst();
      if (!device) throw new ApiError('NOT_FOUND');

      const commands = await tx.selectFrom('device_commands')
        .select(['id', 'command_id', 'type', 'state', 'duration_seconds', 'status', 'failure_reason', 'issued_at', 'expires_at'])
        .where('device_id', '=', deviceId)
        .where('type', 'in', ['set_relay_manual', 'set_relay_auto'])
        .orderBy('issued_at', 'desc')
        .orderBy('id', 'desc')
        .limit(20)
        .execute();

      const ackByCommandId = new Map<string, { result: string; reason: string | null; retry_after_seconds: number | null; received_at: Date }>();
      if (commands.length > 0) {
        const acks = await tx.selectFrom('device_command_acks')
          .select(['command_id', 'result', 'reason', 'retry_after_seconds', 'received_at'])
          .where('command_id', 'in', commands.map(c => c.id))
          .orderBy('received_at', 'desc')
          .orderBy('id', 'desc')
          .execute();
        for (const ack of acks) {
          if (!ackByCommandId.has(ack.command_id)) {
            ackByCommandId.set(ack.command_id, {
              result: ack.result,
              reason: ack.reason,
              retry_after_seconds: ack.retry_after_seconds,
              received_at: ack.received_at,
            });
          }
        }
      }

      return {
        commands: commands.map(({ id, ...rest }) => ({
          ...rest,
          ack: ackByCommandId.get(id) ?? null,
        })),
      };
    });
  }

  async createTemperatureConfig(principal: Principal, deviceId: string, body: DeviceTemperatureConfigDto) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    if (
      !Number.isFinite(body.target_min) ||
      !Number.isFinite(body.target_max) ||
      body.target_min < -40 ||
      body.target_max > 60 ||
      body.target_max - body.target_min < 2 ||
      !Number.isInteger(body.target_min * 2) ||
      !Number.isInteger(body.target_max * 2)
    ) {
      throw new ApiError('VALIDATION_FAILED');
    }

    try {
      return await asService(this.db, async tx => {
        const device = await tx.selectFrom('devices')
          .select(['id', 'device_code', 'status', 'next_config_version_no'])
          .where('id', '=', deviceId)
          .forUpdate()
          .executeTakeFirst();
        if (!device) throw new ApiError('NOT_FOUND');
        if (device.status !== 'active') throw new ApiError('UNPROCESSABLE');

        const latestState = await tx.selectFrom('device_latest_state')
          .select(['config_version_no'])
          .where('device_id', '=', device.id)
          .executeTakeFirst();
        const nextVersion = Math.max(device.next_config_version_no, (latestState?.config_version_no ?? 0) + 1);
        await tx.updateTable('devices')
          .set({ next_config_version_no: nextVersion + 1 })
          .where('id', '=', device.id)
          .execute();

        const superseded = await tx.updateTable('temperature_config_versions')
          .set({ status: 'superseded', version: sql<number>`version + 1`, updated_at: new Date() })
          .where('device_id', '=', device.id)
          .where('status', 'in', ['approved', 'sent'])
          .returning(['id', 'config_version_no'])
          .execute();
        for (const previous of superseded) {
          await tx.insertInto('audit_logs').values({
            action: 'temperature_configs.supersede',
            entity: 'temperature_config_versions',
            entity_id: previous.id,
            actor_id: principal.userId,
            payload: { device_id: device.id, config_version_no: previous.config_version_no },
            created_at: new Date(),
          }).execute();
        }

        const failed = await tx.updateTable('device_commands')
          .set({ status: 'failed', failure_reason: 'superseded_command', updated_at: sql<Date>`clock_timestamp()` })
          .where('device_id', '=', device.id)
          .where('status', 'in', ['queued', 'sent'])
          .returning(['command_id'])
          .execute();
        for (const previous of failed) {
          await tx.insertInto('audit_logs').values({
            action: 'device_commands.supersede',
            entity: 'device_commands',
            entity_id: previous.command_id,
            actor_id: principal.userId,
            payload: { device_id: device.id },
            created_at: new Date(),
          }).execute();
        }

        const issued = (await sql<{ now: Date }>`select clock_timestamp() as now`.execute(tx)).rows[0].now;
        const expires = new Date(issued.getTime() + 30000);
        const config = await tx.insertInto('temperature_config_versions').values({
          device_id: device.id,
          trip_id: null,
          config_version_no: nextVersion,
          target_min: body.target_min,
          target_max: body.target_max,
          status: 'approved',
          issued_by: principal.userId,
          issued_at: issued,
        }).returningAll().executeTakeFirstOrThrow();

        const commandId = randomUUID();
        const payload = {
          schema_version: 1,
          command_id: commandId,
          type: 'set_target_range',
          config_version_no: nextVersion,
          target_min: body.target_min,
          target_max: body.target_max,
          issued_at: issued.toISOString(),
          expires_at: expires.toISOString(),
        };
        await tx.insertInto('device_commands').values({
          command_id: commandId,
          type: 'set_target_range',
          device_id: device.id,
          trip_id: null,
          config_version_id: config.id,
          payload,
          issued_at: issued,
          expires_at: expires,
          status: 'queued',
          issued_by: principal.userId,
        }).execute();

        const outbox = await tx.insertInto('outbox_events').values({
          topic: 'device_command.enqueued',
          payload: { command_id: commandId, device_id: device.id },
          status: 'pending',
        }).returning('id').executeTakeFirstOrThrow();

        await tx.insertInto('audit_logs').values({
          action: 'temperature_configs.admin_device_range',
          entity: 'temperature_config_versions',
          entity_id: config.id,
          actor_id: principal.userId,
          payload: { device_id: device.id, config_version_no: nextVersion, target_min: body.target_min, target_max: body.target_max },
          created_at: new Date(),
        }).execute();
        await tx.insertInto('audit_logs').values({
          action: 'device_commands.create',
          entity: 'device_commands',
          entity_id: commandId,
          actor_id: principal.userId,
          payload: { device_id: device.id, config_version_id: config.id },
          created_at: new Date(),
        }).execute();
        await tx.insertInto('audit_logs').values({
          action: 'outbox_events.create',
          entity: 'outbox_events',
          entity_id: outbox.id,
          actor_id: principal.userId,
          payload: { command_id: commandId },
          created_at: new Date(),
        }).execute();
        await tx.insertInto('audit_logs').values({
          action: 'devices.allocate_config_version',
          entity: 'devices',
          entity_id: device.id,
          actor_id: principal.userId,
          payload: { config_version_no: nextVersion },
          created_at: new Date(),
        }).execute();

        return {
          id: config.id,
          command_id: commandId,
          device_id: device.id,
          config_version_no: nextVersion,
          target_min: Number(config.target_min),
          target_max: Number(config.target_max),
          status: 'queued',
          issued_at: issued.toISOString(),
          expires_at: expires.toISOString(),
        };
      });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
        throw new ApiError('CONFLICT');
      }
      throw error;
    }
  }
}

