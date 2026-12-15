import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql, type Transaction } from 'kysely';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, type ApiRequest } from '../../../../libs/api/errors.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import { resolveEffectiveConnectionState } from '../../../../libs/device-connection.js';
import { extractDoorSensorInfo, formatDoorSensorStatusVi } from '../../../../libs/door-sensor.js';
import { answerFleetQuery, hasCurrentSample } from './fleet-query.js';
import { expandCargoReply, temperatureAdvice } from './cargo-temperature.js';
import type { VoiceQueryDto } from './assistant.dto.js';
import {
  classifyIntent,
  deviceReferences,
  normalizeVietnamese,
  evaluateRolePolicy,
  evaluateTemperatureStatus,
  formatAlertTypeVi,
  formatConfigStatusVi,
  formatShipmentStatusVi,
  formatTempDisplay,
  formatTempSpoken,
  formatTripStatusVi,
  roleScopeLabel,
  roleSuggestions,
  type AssistantIntent,
  type RoleCode,
} from './intent-classifier.js';

type Principal = NonNullable<ApiRequest['principal']>;

function toNum(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function shortCode(prefix: string, id: string): string {
  return `${prefix}-${id.replace(/-/g, '').slice(0, 4).toUpperCase()}`;
}

@Injectable()
export class AssistantService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly config: ConfigService,
  ) {}

  private audit(
    tx: Transaction<DB>,
    actorId: string,
    entityId: string,
    payload: Record<string, string | number | boolean>,
  ) {
    return tx
      .insertInto('audit_logs')
      .values({
        action: 'assistant.voice_query',
        entity: 'assistant',
        entity_id: entityId,
        actor_id: actorId,
        payload,
        created_at: new Date(),
      })
      .execute();
  }

  private envMap(): Record<string, string | undefined> {
    return {
      ASSISTANT_LLM_PROVIDER: this.config.get<string>('ASSISTANT_LLM_PROVIDER'),
      GEMINI_API_KEY: this.config.get<string>('GEMINI_API_KEY'),
      GEMINI_MODEL: this.config.get<string>('GEMINI_MODEL'),
      GROQ_API_KEY: this.config.get<string>('GROQ_API_KEY'),
      GROQ_MODEL: this.config.get<string>('GROQ_MODEL'),
      OLLAMA_BASE_URL: this.config.get<string>('OLLAMA_BASE_URL'),
      OLLAMA_MODEL: this.config.get<string>('OLLAMA_MODEL'),
    };
  }

  private async getTripDoorSummary(
    tx: Transaction<DB>,
    deviceId: string,
    tripId: string,
    departedAt: Date | string | null,
  ) {
    const since = departedAt ? new Date(departedAt) : new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sinceIso = Number.isNaN(since.getTime())
      ? new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      : since.toISOString();

    const [latestTelemetry, countsResult] = await Promise.all([
      tx
        .selectFrom('telemetry_readings')
        .select(['sensor_status'])
        .where('device_id', '=', deviceId)
        .orderBy('received_at', 'desc')
        .orderBy('id', 'desc')
        .limit(1)
        .executeTakeFirst(),
      sql<{ door_open_count: number; door_close_count: number }>`
        with ordered as (
          select
            door_open,
            lag(door_open) over (order by coalesce(measured_at_device, received_at) asc, id asc) as prev_door_open
          from public.telemetry_readings
          where device_id = ${deviceId}::uuid
            and door_open is not null
            and (
              trip_id = ${tripId}::uuid
              or (trip_id is null and received_at >= ${sinceIso}::timestamptz)
            )
        )
        select
          coalesce(count(*) filter (where prev_door_open = false and door_open = true), 0)::int as door_open_count,
          coalesce(count(*) filter (where prev_door_open = true and door_open = false), 0)::int as door_close_count
        from ordered
      `.execute(tx),
    ]);

    const row = countsResult.rows[0];
    return {
      door_open_count: Number(row?.door_open_count ?? 0),
      door_close_count: Number(row?.door_close_count ?? 0),
      ...extractDoorSensorInfo(latestTelemetry?.sensor_status),
    };
  }

  async getMySummary(principal: Principal) {
    const role = principal.roleCode as RoleCode;
    if (!['driver', 'customer', 'admin'].includes(role)) {
      throw new ApiError('FORBIDDEN');
    }

    return asService(this.db, async tx => {
      const profile = await tx
        .selectFrom('profiles')
        .select(['id', 'full_name', 'email', 'phone'])
        .where('id', '=', principal.userId)
        .executeTakeFirst();

      const me = {
        id: principal.userId,
        full_name: profile?.full_name ?? 'Người dùng ColdTrack',
        email: profile?.email ?? '',
        phone: profile?.phone ?? null,
        role_code: role,
        scope_label: roleScopeLabel(role),
      };

      if (role === 'driver') {
        const trips = await tx
          .selectFrom('trips as t')
          .innerJoin('shipments as s', 's.id', 't.shipment_id')
          .innerJoin('devices as d', 'd.id', 't.device_id')
          .leftJoin('vehicles as v', 'v.id', 't.vehicle_id')
          .leftJoin('device_latest_state as dls', 'dls.device_id', 't.device_id')
          .select([
            't.id as trip_id',
            't.shipment_id',
            't.status as trip_status',
            't.version as trip_version',
            't.departed_at',
            't.driver_notes',
            't.device_id',
            's.product_type',
            's.temp_min as shipment_temp_min',
            's.temp_max as shipment_temp_max',
            's.warehouse_notes',
            'd.device_code',
            'd.is_simulated',
            'v.plate as vehicle_plate',
            'dls.temperature_c',
            'dls.humidity_pct',
            'dls.door_open',
            'dls.gps_fix',
            'dls.lat',
            'dls.lng',
            'dls.connection_state',
            'dls.relay_state',
            'dls.control_mode',
            'dls.config_version_no as device_config_version_no',
            'dls.last_received_at',
            'dls.updated_at',
          ])
          .where('t.driver_id', '=', principal.userId)
          .where('s.deleted_at', 'is', null)
          .where('t.status', 'in', ['in_transit', 'scheduled'])
          .orderBy('t.created_at', 'desc')
          .execute();

        const active = trips.find(t => t.trip_status === 'in_transit') ?? trips[0] ?? null;
        if (!active) {
          return {
            me,
            active_trip: null,
            dispatch_hotline: '1900 6868',
            suggestions: roleSuggestions('driver'),
          };
        }

        const [configs, alerts, doorSummary] = await Promise.all([
          tx
            .selectFrom('temperature_config_versions')
            .selectAll()
            .where('trip_id', '=', active.trip_id)
            .orderBy('config_version_no', 'desc')
            .execute(),
          tx
            .selectFrom('alerts')
            .select(['id', 'type', 'status', 'opened_at', 'acknowledged_at', 'version'])
            .where('trip_id', '=', active.trip_id)
            .where('status', 'in', ['open', 'acknowledged'])
            .orderBy('opened_at', 'desc')
            .execute(),
          this.getTripDoorSummary(tx, active.device_id, active.trip_id, active.departed_at),
        ]);

        const activeConfig = configs.find(c => ['approved', 'sent', 'applied'].includes(c.status)) ?? null;
        const targetMin = toNum(activeConfig?.target_min) ?? toNum(active.shipment_temp_min) ?? -20;
        const targetMax = toNum(activeConfig?.target_max) ?? toNum(active.shipment_temp_max) ?? -18;
        const currentTemp = toNum(active.temperature_c);

        return {
          me,
          dispatch_hotline: '1900 6868',
          suggestions: roleSuggestions('driver'),
          active_trip: {
            trip_id: active.trip_id,
            trip_code: shortCode('CT-2026', active.shipment_id),
            shipment_id: active.shipment_id,
            status: active.trip_status,
            status_label: formatTripStatusVi(active.trip_status),
            version: active.trip_version,
            departed_at: active.departed_at,
            driver_notes: active.driver_notes,
            warehouse_notes: active.warehouse_notes,
            product_type: active.product_type,
            vehicle_plate: active.vehicle_plate,
            device_id: active.device_id,
            device_code: active.device_code,
            target_min: targetMin,
            target_max: targetMax,
            config_version_no: activeConfig?.config_version_no ?? null,
            config_status: activeConfig?.status ?? null,
            device_config_version_no: active.device_config_version_no ?? null,
            temperature_c: currentTemp,
            thermal_status:
              currentTemp !== null ? evaluateTemperatureStatus(currentTemp, targetMin, targetMax) : 'Chưa có dữ liệu',
            humidity_pct: toNum(active.humidity_pct),
            door_open: active.door_open,
            ...doorSummary,
            gps_fix: active.gps_fix ?? false,
            lat: toNum(active.lat),
            lng: toNum(active.lng),
            connection_state:
              resolveEffectiveConnectionState({
                connectionState: active.connection_state,
                lastReceivedAt: active.last_received_at,
                updatedAt: active.updated_at,
                isSimulated: active.is_simulated,
              }) ?? 'offline',
            relay_state: active.relay_state,
            control_mode: active.control_mode,
            last_received_at: active.last_received_at,
            alerts: alerts.map(a => ({
              id: a.id,
              type: a.type,
              title: formatAlertTypeVi(a.type),
              status: a.status,
              opened_at: a.opened_at,
              acknowledged_at: a.acknowledged_at,
              version: a.version,
            })),
          },
        };
      }

      if (role === 'customer') {
        const shipments = await tx
          .selectFrom('shipments as s')
          .select([
            's.id',
            's.product_type',
            's.temp_min',
            's.temp_max',
            's.status',
            's.warehouse_notes',
            's.rejected_reason',
            's.created_at',
          ])
          .where('s.customer_id', '=', principal.userId)
          .where('s.deleted_at', 'is', null)
          .orderBy('s.created_at', 'desc')
          .execute();

        const shipmentIds = shipments.map(s => s.id);
        const tripByShipment = new Map<
          string,
          {
            trip_id: string;
            trip_status: string;
            departed_at: Date | null;
            completed_at: Date | null;
            temperature_c: number | null;
            last_received_at: Date | null;
            target_min: number | null;
            target_max: number | null;
            open_alerts_count: number;
          }
        >();

        if (shipmentIds.length > 0) {
          const tripRows = await tx
            .selectFrom('trips as t')
            .leftJoin('device_latest_state as dls', 'dls.device_id', 't.device_id')
            .select([
              't.id as trip_id',
              't.shipment_id',
              't.status as trip_status',
              't.departed_at',
              't.completed_at',
              'dls.temperature_c',
              'dls.last_received_at',
            ])
            .where('t.shipment_id', 'in', shipmentIds)
            .orderBy('t.created_at', 'desc')
            .execute();

          const tripIds = tripRows.map(t => t.trip_id);
          const openAlertsByTrip = new Map<string, number>();
          if (tripIds.length > 0) {
            const alertRows = await tx
              .selectFrom('alerts')
              .select(['trip_id', 'id'])
              .where('trip_id', 'in', tripIds)
              .where('status', 'in', ['open', 'acknowledged'])
              .execute();
            for (const a of alertRows) {
              openAlertsByTrip.set(a.trip_id, (openAlertsByTrip.get(a.trip_id) ?? 0) + 1);
            }
          }

          for (const row of tripRows) {
            if (!tripByShipment.has(row.shipment_id)) {
              tripByShipment.set(row.shipment_id, {
                trip_id: row.trip_id,
                trip_status: row.trip_status,
                departed_at: row.departed_at,
                completed_at: row.completed_at,
                temperature_c: toNum(row.temperature_c),
                last_received_at: row.last_received_at,
                target_min: null,
                target_max: null,
                open_alerts_count: openAlertsByTrip.get(row.trip_id) ?? 0,
              });
            }
          }
        }

        // Strict customer privacy: NEVER expose driver, vehicle, device_id, device_code, or relay/control state.
        return {
          me,
          suggestions: roleSuggestions('customer'),
          shipments: shipments.map(s => {
            const trip = tripByShipment.get(s.id);
            const min = toNum(s.temp_min) ?? -20;
            const max = toNum(s.temp_max) ?? -18;
            const temp = trip?.trip_status === 'in_transit' ? trip.temperature_c : null;
            return {
              shipment_id: s.id,
              shipment_code: shortCode('CT-2026', s.id),
              product_type: s.product_type,
              status: s.status,
              status_label: formatShipmentStatusVi(s.status),
              temp_min: min,
              temp_max: max,
              current_temperature_c: temp,
              thermal_status: temp !== null ? evaluateTemperatureStatus(temp, min, max) : null,
              last_updated_at: trip?.last_received_at ?? null,
              open_alerts_count: trip?.open_alerts_count ?? 0,
              warehouse_notes: s.warehouse_notes,
              rejected_reason: s.rejected_reason,
              created_at: s.created_at,
            };
          }),
        };
      }

      // Admin / Manager
      const trips = await tx
        .selectFrom('trips as t')
        .innerJoin('shipments as s', 's.id', 't.shipment_id')
        .innerJoin('devices as d', 'd.id', 't.device_id')
        .leftJoin('profiles as dr', 'dr.id', 't.driver_id')
        .leftJoin('device_latest_state as dls', 'dls.device_id', 't.device_id')
        .select([
          't.id as trip_id',
          't.shipment_id',
          't.status as trip_status',
          't.version as trip_version',
          't.device_id',
          's.product_type',
          's.temp_min as shipment_temp_min',
          's.temp_max as shipment_temp_max',
          'dr.full_name as driver_name',
          'd.device_code',
          'd.is_simulated',
          'dls.temperature_c',
          'dls.connection_state',
          'dls.config_version_no as device_config_version_no',
          'dls.last_received_at',
          'dls.updated_at',
        ])
        .where('s.deleted_at', 'is', null)
        .where('t.status', 'in', ['in_transit', 'scheduled'])
        .orderBy('t.created_at', 'desc')
        .execute();

      const tripIds = trips.map(t => t.trip_id);
      const latestConfigByTrip = new Map<
        string,
        { config_version_no: number; status: string; target_min: number; target_max: number }
      >();
      if (tripIds.length > 0) {
        const configs = await tx
          .selectFrom('temperature_config_versions')
          .select(['trip_id', 'config_version_no', 'status', 'target_min', 'target_max'])
          .where('trip_id', 'in', tripIds)
          .where('status', 'in', ['approved', 'sent', 'applied'])
          .orderBy('config_version_no', 'desc')
          .execute();
        for (const c of configs) {
          if (c.trip_id && !latestConfigByTrip.has(c.trip_id)) {
            latestConfigByTrip.set(c.trip_id, {
              config_version_no: c.config_version_no,
              status: c.status,
              target_min: toNum(c.target_min) ?? -20,
              target_max: toNum(c.target_max) ?? -18,
            });
          }
        }
      }

      const openAlerts = await tx
        .selectFrom('alerts')
        .select(['id'])
        .where('status', 'in', ['open', 'acknowledged'])
        .execute();

      return {
        me,
        suggestions: roleSuggestions('admin'),
        open_alerts_count: openAlerts.length,
        trips: trips.map(t => {
          const cfg = latestConfigByTrip.get(t.trip_id);
          const min = cfg?.target_min ?? toNum(t.shipment_temp_min) ?? -20;
          const max = cfg?.target_max ?? toNum(t.shipment_temp_max) ?? -18;
          const temp = toNum(t.temperature_c);
          return {
            trip_id: t.trip_id,
            trip_code: shortCode('CT-2026', t.shipment_id),
            shipment_id: t.shipment_id,
            status: t.trip_status,
            status_label: formatTripStatusVi(t.trip_status),
            version: t.trip_version,
            product_type: t.product_type,
            driver_name: t.driver_name ?? 'Tài xế',
            device_id: t.device_id,
            device_code: t.device_code,
            connection_state:
              resolveEffectiveConnectionState({
                connectionState: t.connection_state,
                lastReceivedAt: t.last_received_at,
                updatedAt: t.updated_at,
                isSimulated: t.is_simulated,
              }) ?? 'offline',
            temperature_c: temp,
            thermal_status: temp !== null ? evaluateTemperatureStatus(temp, min, max) : 'Chưa có dữ liệu',
            target_min: min,
            target_max: max,
            server_config_version_no: cfg?.config_version_no ?? null,
            server_config_status: cfg?.status ?? null,
            device_config_version_no: t.device_config_version_no ?? null,
            last_received_at: t.last_received_at,
          };
        }),
      };
    });
  }

  async handleVoiceQuery(principal: Principal, body: VoiceQueryDto) {
    const role = principal.roleCode as RoleCode;
    if (!['driver', 'customer', 'admin'].includes(role)) {
      throw new ApiError('FORBIDDEN');
    }

    const classified = await classifyIntent(expandCargoReply(body.text, body.context_cargo), this.envMap());
    const codes = deviceReferences(body.text);
    const fleetRequest = /\b(tat ca cac xe|toan doi|bien so xe|xe nao|thiet bi nao)\b/.test(normalizeVietnamese(body.text));
    const crossScope = role !== 'admin' && (fleetRequest || Boolean(body.context_device_code) || codes.length > 1 ||
      (role === 'customer' && codes.length > 0));
    const policy = evaluateRolePolicy(role, crossScope ? 'forbidden_other_data' : classified.intent);

    return asService(this.db, async tx => {
      if (!policy.allowed) {
        await this.audit(tx, principal.userId, body.trip_id ?? body.shipment_id ?? principal.userId, {
          role,
          intent: classified.intent,
          classifier: classified.classifier,
          allowed: false,
          refusal_code: policy.refusalCode ?? 'RBAC_FORBIDDEN',
        });

        return {
          allowed: false,
          role_code: role,
          scope_label: roleScopeLabel(role),
          intent: classified.intent,
          classifier: classified.classifier,
          display_text: policy.displayText!,
          spoken_text: policy.spokenText!,
          pending_action: null,
          suggestions: roleSuggestions(role),
        };
      }

      const advice = classified.intent === 'recommend_temperature' ? temperatureAdvice(classified.cargo) : null;
      const result = advice ?? await this.executeScopedQuery(tx, principal, role, classified.intent, classified.noteText, body);

      await this.audit(tx, principal.userId, body.trip_id ?? body.shipment_id ?? principal.userId, {
        role,
        intent: classified.intent,
        classifier: classified.classifier,
        allowed: result.allowed,
        ...(advice && classified.cargo ? { cargo: classified.cargo } : {}),
      });

      return {
        ...result,
        role_code: role,
        scope_label: roleScopeLabel(role),
        intent: classified.intent,
        classifier: classified.classifier,
        suggestions: advice?.suggestions ?? roleSuggestions(role),
      };
    });
  }

  private async executeScopedQuery(
    tx: Transaction<DB>,
    principal: Principal,
    role: RoleCode,
    intent: AssistantIntent,
    noteText: string | undefined,
    body: VoiceQueryDto,
  ): Promise<{
    allowed: boolean;
    display_text: string;
    spoken_text: string;
    context_device_code?: string | null;
    pending_action: { type: string; label: string; payload: Record<string, unknown> } | null;
  }> {
    if (intent === 'help_capabilities') {
      const example = ' Bạn cũng có thể hỏi “Tôm đông lạnh nên để bao nhiêu độ?”.';
      if (role === 'driver') {
        const msg =
          'Tôi hỗ trợ đọc nhiệt độ, cửa thùng, máy lạnh, phiên bản ngưỡng, cảnh báo và ghi chú cho chuyến xe đang phân công cho bạn.' + example;
        return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
      }
      if (role === 'customer') {
        const msg =
          'Tôi hỗ trợ tra cứu trạng thái, nhiệt độ, dải yêu cầu và cảnh báo của các lô hàng thuộc tài khoản của bạn.' + example;
        return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
      }
      const msg =
        'Tôi hỗ trợ tra cứu chuyến xe, cảnh báo và phiên bản ngưỡng.' + example;
      return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
    }

    if (role === 'driver') {
      let tripQuery = tx
        .selectFrom('trips as t')
        .innerJoin('shipments as s', 's.id', 't.shipment_id')
        .innerJoin('devices as d', 'd.id', 't.device_id')
        .leftJoin('device_latest_state as dls', 'dls.device_id', 't.device_id')
        .select([
          't.id as trip_id',
          't.shipment_id',
          't.status as trip_status',
          't.version as trip_version',
          't.departed_at',
          't.device_id',
          'dls.last_fresh_sample_at',
          's.product_type',
          's.temp_min',
          's.temp_max',
          'd.device_code',
          'd.is_simulated',
          'dls.temperature_c',
          'dls.humidity_pct',
          'dls.door_open',
          'dls.connection_state',
          'dls.relay_state',
          'dls.control_mode',
          'dls.config_version_no as device_config_version_no',
          'dls.last_received_at',
          'dls.updated_at',
        ])
        .where('t.driver_id', '=', principal.userId)
        .where('s.deleted_at', 'is', null);

      if (body.shipment_id) tripQuery = tripQuery.where('s.id', '=', body.shipment_id);
      if (body.trip_id) {
        tripQuery = tripQuery.where('t.id', '=', body.trip_id);
      } else {
        tripQuery = tripQuery.where('t.status', 'in', ['in_transit', 'scheduled']).orderBy('t.status').orderBy('t.created_at', 'desc');
      }

      const trip = await tripQuery.executeTakeFirst();
      if (!trip) {
        const msg = body.trip_id
          ? 'Bạn không có quyền truy cập chuyến xe này hoặc chuyến không thuộc tài khoản của bạn.'
          : 'Hiện tại bạn chưa có chuyến xe nào đang được phân công.';
        return { allowed: !body.trip_id, display_text: msg, spoken_text: msg, pending_action: null };
      }

      const [reference] = deviceReferences(body.text);
      if (reference && reference !== trip.device_code.toUpperCase().replace(/[ .-]/g, '')) {
        const msg = 'Bạn chỉ được tra cứu thiết bị của chuyến xe được phân công.';
        return { allowed: false, display_text: msg, spoken_text: msg, pending_action: null };
      }
      const cfg = await tx
        .selectFrom('temperature_config_versions')
        .select(['config_version_no', 'status', 'target_min', 'target_max'])
        .where('trip_id', '=', trip.trip_id)
        .where('status', 'in', ['approved', 'sent', 'applied'])
        .orderBy('config_version_no', 'desc')
        .executeTakeFirst();

      const min = toNum(cfg?.target_min) ?? toNum(trip.temp_min) ?? -20;
      const max = toNum(cfg?.target_max) ?? toNum(trip.temp_max) ?? -18;
      const fresh = hasCurrentSample(trip);
      const temp = fresh ? toNum(trip.temperature_c) : null;
      const code = shortCode('CT-2026', trip.shipment_id);

      if (intent === 'check_temperature' || intent === 'check_excursions' || intent === 'check_device_status') {
        if (temp === null) {
          const msg = `Chuyến ${code} chưa có dữ liệu nhiệt độ mới từ thiết bị ${trip.device_code}.`;
          return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
        }
        const status = evaluateTemperatureStatus(temp, min, max);
        return {
          allowed: true,
          display_text: `Chuyến ${code}: Nhiệt độ hiện tại ${formatTempDisplay(temp)} (${status}). Dải yêu cầu ${formatTempDisplay(min)} đến ${formatTempDisplay(max)}.`,
          spoken_text: `Chuyến ${code} hiện tại là ${formatTempSpoken(temp)}, trạng thái ${status}. Dải yêu cầu từ ${formatTempSpoken(min)} đến ${formatTempSpoken(max)}.`,
          pending_action: null,
        };
      }

      if (intent === 'check_door_and_cooling' || intent === 'check_offline') {
        if (!fresh) {
          const msg = `Thiết bị ${trip.device_code} mất kết nối hoặc chưa có dữ liệu cảm biến mới.`;
          return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
        }
        const doorSummary = await this.getTripDoorSummary(tx, trip.device_id, trip.trip_id, trip.departed_at);
        const doorText = trip.door_open === true ? 'đang mở' : trip.door_open === false ? 'đã đóng' : 'chưa rõ';
        const modeText = trip.control_mode === 'manual_off' ? 'tắt thủ công' : 'tự động';
        const isOnline =
          resolveEffectiveConnectionState({
            connectionState: trip.connection_state,
            lastReceivedAt: trip.last_received_at,
            updatedAt: trip.updated_at,
            isSimulated: trip.is_simulated,
          }) === 'online';
        const connText = isOnline ? 'trực tuyến' : 'mất kết nối';
        const sensorText = formatDoorSensorStatusVi(doorSummary.door_sensor_status);
        const distText =
          doorSummary.door_distance_cm !== null ? ` (${doorSummary.door_distance_cm.toFixed(1).replace('.', ',')} cm)` : '';
        const humidity = trip.humidity_pct === null ? 'chưa rõ' : Number(trip.humidity_pct).toLocaleString('vi-VN') + '%';
        const msg = `Thiết bị ${trip.device_code} đang ${connText}. Độ ẩm ${humidity}. Cửa thùng ${doorText} (mở ${doorSummary.door_open_count} lần, đóng ${doorSummary.door_close_count} lần), cảm biến siêu âm ${sensorText}${distText}, chế độ máy lạnh ${modeText}.`;
        return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
      }

      if (intent === 'check_threshold_version') {
        const vLabel = cfg ? `phiên bản v${cfg.config_version_no} (${formatConfigStatusVi(cfg.status)})` : 'ngưỡng mặc định của lô hàng';
        const display = `Chuyến ${code} đang áp dụng ${vLabel}: ${formatTempDisplay(min)} đến ${formatTempDisplay(max)}.`;
        const spoken = `Chuyến ${code} đang áp dụng ${vLabel}, từ ${formatTempSpoken(min)} đến ${formatTempSpoken(max)}.`;
        return { allowed: true, display_text: display, spoken_text: spoken, pending_action: null };
      }

      if (intent === 'check_alerts' || intent === 'acknowledge_alert') {
        const openAlerts = await tx
          .selectFrom('alerts')
          .select(['id', 'type', 'status', 'version'])
          .where('trip_id', '=', trip.trip_id)
          .where('status', 'in', ['open', 'acknowledged'])
          .orderBy('opened_at', 'desc')
          .execute();

        if (openAlerts.length === 0) {
          const msg = `Chuyến ${code} hiện không có cảnh báo nào đang mở.`;
          return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
        }
        const first = openAlerts[0];
        const title = formatAlertTypeVi(first.type);
        if (intent === 'acknowledge_alert' && first.status === 'open') {
          return {
            allowed: true,
            display_text: `Tìm thấy cảnh báo "${title}". Nhấn xác nhận bên dưới để báo đã tiếp nhận.`,
            spoken_text: `Chuyến ${code} có cảnh báo ${title}. Vui lòng chạm nút xác nhận trên màn hình để ghi nhận.`,
            pending_action: {
              type: 'acknowledge_alert',
              label: `Xác nhận đã nhận: ${title}`,
              payload: { alert_id: first.id, version: first.version },
            },
          };
        }
        const msg = `Chuyến ${code} đang có ${openAlerts.length} cảnh báo: mới nhất là ${title}.`;
        return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
      }

      if (intent === 'add_trip_note') {
        if (!noteText) {
          const msg = 'Hãy nhập nội dung cần ghi chú cho chuyến xe.';
          return { allowed: false, display_text: msg, spoken_text: msg, pending_action: null };
        }
        const note = noteText;
        return {
          allowed: true,
          display_text: `Chuẩn bị lưu ghi chú cho chuyến ${code}: "${note}". Nhấn xác nhận để lưu.`,
          spoken_text: `Đã chuẩn bị ghi chú cho chuyến ${code}. Vui lòng chạm nút xác nhận để lưu.`,
          pending_action: {
            type: 'add_trip_note',
            label: `Lưu ghi chú: "${note}"`,
            payload: { trip_id: trip.trip_id, version: trip.trip_version, driver_notes: note },
          },
        };
      }

      const msg = `Chuyến ${code} chở ${trip.product_type}, trạng thái ${formatTripStatusVi(trip.trip_status)}.`;
      return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
    }

    if (role === 'customer') {
      let query = tx
        .selectFrom('shipments as s')
        .select(['s.id', 's.product_type', 's.status', 's.temp_min', 's.temp_max'])
        .where('s.customer_id', '=', principal.userId)
        .where('s.deleted_at', 'is', null);

      if (body.shipment_id) {
        query = query.where('s.id', '=', body.shipment_id);
      } else {
        query = query.orderBy('s.created_at', 'desc');
      }

      const shipments = await query.execute();
      if (shipments.length === 0) {
        const msg = body.shipment_id
          ? 'Bạn không có quyền truy cập lô hàng này hoặc lô hàng không thuộc tài khoản của bạn.'
          : 'Tài khoản của bạn hiện chưa có lô hàng nào.';
        return { allowed: !body.shipment_id, display_text: msg, spoken_text: msg, pending_action: null };
      }

      const target = shipments[0];
      const code = shortCode('CT-2026', target.id);
      const min = toNum(target.temp_min) ?? -20;
      const max = toNum(target.temp_max) ?? -18;

      if (intent === 'check_threshold_version') {
        const display = `Lô hàng ${code} (${target.product_type}) yêu cầu dải nhiệt độ từ ${formatTempDisplay(min)} đến ${formatTempDisplay(max)}.`;
        const spoken = `Lô hàng ${code} yêu cầu dải nhiệt độ từ ${formatTempSpoken(min)} đến ${formatTempSpoken(max)}.`;
        return { allowed: true, display_text: display, spoken_text: spoken, pending_action: null };
      }

      const trip = await tx
        .selectFrom('trips as t')
        .leftJoin('device_latest_state as dls', 'dls.device_id', 't.device_id')
        .innerJoin('devices as d', 'd.id', 't.device_id')
        .select(['t.id as trip_id', 't.status', 'dls.temperature_c', 'dls.connection_state',
          'dls.last_received_at', 'dls.last_fresh_sample_at', 'd.is_simulated'])
        .where('t.shipment_id', '=', target.id)
        .orderBy('t.created_at', 'desc')
        .executeTakeFirst();

      if (intent === 'check_alerts') {
        if (!trip) {
          const msg = `Lô hàng ${code} hiện chưa có cảnh báo nào.`;
          return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
        }
        const openAlerts = await tx
          .selectFrom('alerts')
          .select(['type'])
          .where('trip_id', '=', trip.trip_id)
          .where('status', 'in', ['open', 'acknowledged'])
          .execute();
        const msg =
          openAlerts.length === 0
            ? `Lô hàng ${code} hiện không có cảnh báo nào đang mở.`
            : `Lô hàng ${code} đang có ${openAlerts.length} cảnh báo: ${formatAlertTypeVi(openAlerts[0].type)}.`;
        return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
      }

      if (intent === 'check_temperature' || intent === 'check_excursions') {
        const temp = trip?.status === 'in_transit' && hasCurrentSample(trip) ? toNum(trip.temperature_c) : null;
        if (temp === null) {
          const msg = `Lô hàng ${code} đang ở trạng thái ${formatShipmentStatusVi(target.status)}, chưa có số liệu nhiệt độ trực tiếp.`;
          return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
        }
        const status = evaluateTemperatureStatus(temp, min, max);
        return {
          allowed: true,
          display_text: `Lô hàng ${code}: Nhiệt độ hiện tại ${formatTempDisplay(temp)} (${status}).`,
          spoken_text: `Lô hàng ${code} hiện tại là ${formatTempSpoken(temp)}, trạng thái ${status}.`,
          pending_action: null,
        };
      }

      const msg = `Bạn hiện có ${shipments.length} lô hàng. Lô mới nhất ${code} (${target.product_type}) đang ở trạng thái ${formatShipmentStatusVi(target.status)}.`;
      return { allowed: true, display_text: msg, spoken_text: msg, pending_action: null };
    }

    return answerFleetQuery(tx, intent, body);
  }
}
