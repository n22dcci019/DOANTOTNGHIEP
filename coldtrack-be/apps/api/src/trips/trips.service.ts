import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CompiledQuery, sql, type Transaction } from 'kysely';
import { evaluateLockedTrip } from '../../../../libs/trip-evaluation.js';
import { calculateRouteDistanceKm, filterStationaryPoints, haversineDistanceKm } from '../../../../libs/geo.js';
import { randomUUID } from 'node:crypto';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, assertVersion, type ApiRequest } from '../../../../libs/api/errors.js';
import { proofFormat } from '../../../../libs/api/proof-upload.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import { tripsWithTemperature } from '../temperature-configs/trip-temperature.js';
import type { TripGpsPointDto, TripNotesDto, TripProofDto, TripVersionDto } from './trips.dto.js';

type Principal = NonNullable<ApiRequest['principal']>;

@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);
  private storageClient?: SupabaseClient;
  constructor(@Inject(DATABASE) private readonly db: Database, private readonly config: ConfigService) {}

  private storage() {
    return (this.storageClient ??= createClient(this.config.getOrThrow<string>('SUPABASE_URL'),
      this.config.get<string>('SUPABASE_SECRET_KEY') || this.config.getOrThrow<string>('SUPABASE_SERVICE_ROLE_KEY'), {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(15000) }) },
      })).storage.from('delivery-proofs');
  }

  private driver(principal: Principal) {
    if (principal.roleCode !== 'driver') throw new ApiError('FORBIDDEN');
  }

  private async locked(tx: Transaction<DB>, principal: Principal, id: string) {
    const scoped = await tx.selectFrom('trips').select(['shipment_id', 'device_id']).where('id', '=', id)
      .where('driver_id', '=', principal.userId).executeTakeFirst();
    if (!scoped) throw new ApiError('NOT_FOUND');
    // Same parent -> trip lock order as shipments.cancel, avoiding cross-action deadlocks.
    const shipment = await tx.selectFrom('shipments').selectAll().where('id', '=', scoped.shipment_id)
      .where('deleted_at', 'is', null).forUpdate().executeTakeFirst();
    // Match ingest's device -> session order, including when no segment exists yet.
    await tx.selectFrom('devices').select('id').where('id', '=', scoped.device_id).forUpdate().executeTakeFirstOrThrow();
    const trip = await tx.selectFrom('trips').selectAll().where('id', '=', id).where('shipment_id', '=', scoped.shipment_id)
      .where('driver_id', '=', principal.userId).forUpdate().executeTakeFirst();
    if (!shipment || !trip) throw new ApiError('NOT_FOUND');
    return { trip, shipment };
  }

  private audit(tx: Transaction<DB>, action: string, entity: string, id: string, actor: string, payload: Record<string, string | number>) {
    return tx.insertInto('audit_logs').values({ action, entity, entity_id: id, actor_id: actor, payload, created_at: new Date() }).execute();
  }

  async list(principal: Principal) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('NOT_FOUND');
    return asService(this.db, tx => {
      let query = tripsWithTemperature(tx).selectAll('trips')
        .select(sql<number | null>`case when trips.status = 'completed' then (
          select r.temperature_c::float8 from public.telemetry_readings r
          where r.trip_id = trips.id and r.device_id = trips.device_id
            and r.measured_at_device between trips.departed_at and trips.completed_at
            and r.time_quality = 'good' and r.temperature_c is not null
            and lower(coalesce(r.sensor_status->>'temp', r.sensor_status->>'temperature_c')) = 'ok'
          order by r.measured_at_device desc, r.id desc limit 1
        ) end`.as('final_temperature_c'));
      if (principal.roleCode === 'driver') query = query.where('trips.driver_id', '=', principal.userId);
      return query.orderBy('trips.created_at').orderBy('trips.id').execute();
    });
  }

  async get(principal: Principal, id: string) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('NOT_FOUND');
    return asService(this.db, async tx => {
      let query = tripsWithTemperature(tx).selectAll('trips').where('trips.id', '=', id);
      if (principal.roleCode === 'driver') query = query.where('trips.driver_id', '=', principal.userId);
      const trip = await query.executeTakeFirst();
      if (!trip) throw new ApiError('NOT_FOUND');
      return trip;
    });
  }

  async depart(principal: Principal, id: string, body: TripVersionDto) {
    this.driver(principal);
    return asService(this.db, async tx => {
      const { trip, shipment } = await this.locked(tx, principal, id);
      // State precedes version here so concurrent depart requests yield 200/422,
      // as required. A stale version on a still-scheduled trip yields 409.
      if (trip.status !== 'scheduled' || shipment.status !== 'scheduled') throw new ApiError('UNPROCESSABLE');
      assertVersion(trip, body.version);
      const fresh = await tx.selectFrom('device_latest_state').select(['device_id', 'config_version_no']).where('device_id', '=', trip.device_id)
        .where('last_fresh_sample_at', '>=', sql<Date>`clock_timestamp() - interval '60 seconds'`)
        .where('last_fresh_sample_at', '<=', sql<Date>`clock_timestamp()`).executeTakeFirst();
      if (!fresh) throw new ApiError('UNPROCESSABLE');
      const config = await tx.selectFrom('temperature_config_versions').select(['id', 'config_version_no'])
        .where('trip_id', '=', trip.id).where('status', '!=', 'superseded').orderBy('config_version_no', 'desc').executeTakeFirst();
      if (config && fresh.config_version_no !== config.config_version_no) throw new ApiError('UNPROCESSABLE');
      const boot = await tx.selectFrom('device_boots').select('boot_id').where('device_id', '=', trip.device_id)
        .where('status', '=', 'active').forUpdate().executeTakeFirst();
      if (!boot) throw new ApiError('UNPROCESSABLE');
      const sample = await tx.selectFrom('telemetry_readings').select('monotonic_ms').where('device_id', '=', trip.device_id)
        .where('boot_id', '=', boot.boot_id).where('is_backfill', '=', false).orderBy('sequence_no', 'desc').executeTakeFirst();
      const segment = await tx.insertInto('device_sessions').values({ device_id: trip.device_id, boot_id: boot.boot_id,
        trip_id: trip.id, started_at: sql<Date>`clock_timestamp()`, ended_at: null,
        start_monotonic_ms: sample?.monotonic_ms ?? null, end_monotonic_ms: null }).returning('id').executeTakeFirstOrThrow();
      // Telemetry, not ACK state, proves the device is using this configuration.
      // No config preserves 2.4 behavior; only superseded rows do not select one.
      const updated = await tx.updateTable('trips').set({ status: 'in_transit',
        departed_at: sql<Date>`(select started_at from public.device_sessions where id=${segment.id})`,
        departure_config_version_id: config?.id ?? null,
        version: sql<number>`version + 1`, updated_at: new Date() }).where('id', '=', id).returningAll().executeTakeFirstOrThrow();
      await tx.updateTable('shipments').set({ status: 'in_transit', version: sql<number>`version + 1`, updated_at: new Date() })
        .where('id', '=', shipment.id).execute();
      await this.audit(tx, 'trips.depart', 'trips', id, principal.userId, { version: updated.version, status: 'in_transit' });
      await this.audit(tx, 'shipments.depart', 'shipments', shipment.id, principal.userId, { trip_id: id, version: shipment.version + 1, status: 'in_transit' });
      return updated;
    });
  }

  async evaluate(principal: Principal, id: string, body: TripVersionDto) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      const trip = await tx.selectFrom('trips').selectAll().where('id', '=', id).forNoKeyUpdate().executeTakeFirst();
      if (!trip) throw new ApiError('NOT_FOUND');
      if (trip.status !== 'completed') throw new ApiError('UNPROCESSABLE');
      assertVersion(trip, body.version);
      return evaluateLockedTrip((text, values) => tx.executeQuery(CompiledQuery.raw(text, values)), id, trip.result, principal.userId);
    });
  }

  async complete(principal: Principal, id: string, body: TripVersionDto) {
    this.driver(principal);
    return asService(this.db, async tx => {
      const { trip, shipment } = await this.locked(tx, principal, id);
      if (trip.status !== 'in_transit' || shipment.status !== 'in_transit') throw new ApiError('UNPROCESSABLE');
      assertVersion(trip, body.version);
      const proof = await tx.selectFrom('delivery_proofs').select('id').where('trip_id', '=', id).executeTakeFirst();
      if (!proof) throw new ApiError('UNPROCESSABLE');
      const segments = await tx.selectFrom('device_sessions').select(['id', 'boot_id']).where('device_id', '=', trip.device_id)
        .where('trip_id', '=', id).where('ended_at', 'is', null).orderBy('id').forUpdate().execute();
      const { rows: [boundary] } = await sql<{ at: string }>`select clock_timestamp()::text as at`.execute(tx);
      for (const segment of segments) {
        await tx.updateTable('device_sessions').set({ ended_at: sql<Date>`${boundary.at}::timestamptz`,
          end_monotonic_ms: sql<string>`(select monotonic_ms from public.telemetry_readings
            where device_id=${trip.device_id} and boot_id=${segment.boot_id} and trip_id=${id}
              and measured_at_device < ${boundary.at}::timestamptz order by sequence_no desc limit 1)` })
          .where('id', '=', segment.id).execute();
        // A sample may have arrived before complete with a future device clock.
        // Reconcile the now-known exclusive boundary within this transaction.
        await tx.updateTable('telemetry_readings').set({ trip_id: null, session_id: null }).where('device_id', '=', trip.device_id)
          .where('boot_id', '=', segment.boot_id).where('trip_id', '=', id)
          .where('measured_at_device', '>=', sql<Date>`${boundary.at}::timestamptz`).execute();
      }
      const savedGps = await tx.selectFrom('trip_gps_points')
        .select(['lat', 'lng', 'temperature_c', 'recorded_at'])
        .where('trip_id', '=', id)
        .orderBy('recorded_at', 'asc')
        .orderBy('id', 'asc')
        .execute();

      let routePoints = savedGps.map(p => ({
        lat: Number(p.lat),
        lng: Number(p.lng),
      }));

      if (routePoints.length === 0) {
        const rawReadings = await tx.selectFrom('telemetry_readings')
          .select(['lat', 'lng', 'temperature_c', 'measured_at_device', 'received_at'])
          .where('trip_id', '=', id)
          .where('gps_fix', '=', true)
          .where('lat', 'is not', null)
          .where('lng', 'is not', null)
          .orderBy('measured_at_device', 'asc')
          .orderBy('id', 'asc')
          .execute();
        const deduped = filterStationaryPoints(
          rawReadings.map(r => ({
            lat: Number(r.lat),
            lng: Number(r.lng),
            temperature_c: r.temperature_c,
            recorded_at: r.measured_at_device ?? r.received_at,
          })),
          10,
        );
        for (const pt of deduped) {
          await tx.insertInto('trip_gps_points').values({
            trip_id: id,
            device_id: trip.device_id,
            lat: pt.lat,
            lng: pt.lng,
            temperature_c: pt.temperature_c,
            recorded_at: pt.recorded_at,
          }).execute();
        }
        routePoints = deduped.map(p => ({ lat: p.lat, lng: p.lng }));
      }

      const totalDistanceKm = calculateRouteDistanceKm(routePoints);
      const departedMs = trip.departed_at ? new Date(trip.departed_at).getTime() : NaN;
      const completedMs = new Date(boundary.at).getTime();
      const totalDurationSeconds =
        Number.isFinite(departedMs) && Number.isFinite(completedMs)
          ? Math.max(0, Math.round((completedMs - departedMs) / 1000))
          : 0;

      const updated = await tx.updateTable('trips').set({ status: 'completed', completed_at: sql<Date>`${boundary.at}::timestamptz`,
        total_distance_km: totalDistanceKm, total_duration_seconds: totalDurationSeconds, route_points_count: routePoints.length,
        result: 'pending_evaluation', version: sql<number>`version + 1`, updated_at: new Date() })
        .where('id', '=', id).returningAll().executeTakeFirstOrThrow();
      await tx.updateTable('shipments').set({ status: 'completed', version: sql<number>`version + 1`, updated_at: new Date() })
        .where('id', '=', shipment.id).execute();
      await this.audit(tx, 'trips.complete', 'trips', id, principal.userId, { version: updated.version, status: 'completed', result: 'pending_evaluation' });
      await this.audit(tx, 'shipments.complete', 'shipments', shipment.id, principal.userId, { trip_id: id, version: shipment.version + 1, status: 'completed' });
      return updated;
    });
  }

  async notes(principal: Principal, id: string, body: TripNotesDto) {
    this.driver(principal);
    return asService(this.db, async tx => {
      const { trip, shipment } = await this.locked(tx, principal, id);
      if (!['scheduled', 'in_transit'].includes(trip.status) || shipment.status !== trip.status) throw new ApiError('UNPROCESSABLE');
      assertVersion(trip, body.version);
      const updated = await tx.updateTable('trips').set({ driver_notes: body.driver_notes, version: sql<number>`version + 1`, updated_at: new Date() })
        .where('id', '=', id).returningAll().executeTakeFirstOrThrow();
      await this.audit(tx, 'trips.update_notes', 'trips', id, principal.userId, { version: updated.version });
      return updated;
    });
  }

  async proof(principal: Principal, id: string, body: TripProofDto, file: Express.Multer.File, requestId: string) {
    this.driver(principal);
    const format = proofFormat(file);
    const path = `proofs/${id}/${randomUUID()}.${format.ext}`;
    let uploaded = false;
    try {
      return await asService(this.db, async tx => {
        const { trip, shipment } = await this.locked(tx, principal, id);
        if (trip.status !== 'in_transit' || shipment.status !== 'in_transit') throw new ApiError('UNPROCESSABLE');
        const duplicate = await tx.selectFrom('delivery_proofs').select('id').where('trip_id', '=', id).executeTakeFirst();
        if (duplicate) throw new ApiError('CONFLICT');
        assertVersion(trip, body.version);
        const result = await this.storage().upload(path, file.buffer, { contentType: format.mime, upsert: false });
        if (result.error) {
          this.logger.error(`[${requestId}] Proof Storage upload failed`);
          throw new ApiError('INTERNAL');
        }
        uploaded = true;
        const proof = await tx.insertInto('delivery_proofs').values({ trip_id: id, photo_path: path,
          signed_by: body.signed_by, received_at: new Date(), created_by: principal.userId }).returningAll().executeTakeFirstOrThrow();
        await tx.updateTable('trips').set({ version: sql<number>`version + 1`, updated_at: new Date() }).where('id', '=', id).execute();
        await this.audit(tx, 'delivery_proofs.create', 'delivery_proofs', proof.id, principal.userId, { trip_id: id });
        await this.audit(tx, 'trips.proof', 'trips', id, principal.userId, { proof_id: proof.id, version: trip.version + 1 });
        return { ...proof, trip_version: trip.version + 1 };
      });
    } catch (error) {
      if (uploaded) {
        try {
          const result = await this.storage().remove([path]);
          if (result.error) throw result.error;
        } catch {
          this.logger.error(`[${requestId}] Proof Storage compensation failed; manual cleanup required path=${path}`);
          throw new ApiError('INTERNAL');
        }
      }
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') throw new ApiError('CONFLICT');
      throw error;
    }
  }

  async getRoute(principal: Principal, id: string) {
    if (!['admin', 'driver', 'customer'].includes(principal.roleCode)) throw new ApiError('NOT_FOUND');
    return asService(this.db, async tx => {
      const trip = await tx.selectFrom('trips as t')
        .innerJoin('shipments as s', 's.id', 't.shipment_id')
        .select([
          't.id',
          't.status',
          't.driver_id',
          't.device_id',
          't.departed_at',
          't.completed_at',
          't.total_distance_km',
          't.total_duration_seconds',
          's.customer_id',
          's.deleted_at',
        ])
        .where('t.id', '=', id)
        .executeTakeFirst();

      if (!trip || trip.deleted_at !== null) throw new ApiError('NOT_FOUND');
      if (principal.roleCode === 'driver' && trip.driver_id !== principal.userId) throw new ApiError('NOT_FOUND');
      if (principal.roleCode === 'customer' && trip.customer_id !== principal.userId) throw new ApiError('NOT_FOUND');

      const saved = await tx.selectFrom('trip_gps_points')
        .select(['lat', 'lng', 'temperature_c', 'recorded_at'])
        .where('trip_id', '=', id)
        .orderBy('recorded_at', 'asc')
        .orderBy('id', 'asc')
        .execute();

      let points = saved.map(p => ({
        lat: Number(p.lat),
        lng: Number(p.lng),
        temperature_c: p.temperature_c !== null ? Number(p.temperature_c) : null,
        recorded_at: p.recorded_at instanceof Date ? p.recorded_at.toISOString() : String(p.recorded_at),
      }));

      if (points.length === 0) {
        const rawReadings = await tx.selectFrom('telemetry_readings')
          .select(['lat', 'lng', 'temperature_c', 'measured_at_device', 'received_at'])
          .where('trip_id', '=', id)
          .where('gps_fix', '=', true)
          .where('lat', 'is not', null)
          .where('lng', 'is not', null)
          .orderBy('measured_at_device', 'asc')
          .orderBy('id', 'asc')
          .execute();
        points = filterStationaryPoints(
          rawReadings.map(r => {
            const ts = r.measured_at_device ?? r.received_at;
            return {
              lat: Number(r.lat),
              lng: Number(r.lng),
              temperature_c: r.temperature_c !== null ? Number(r.temperature_c) : null,
              recorded_at: ts instanceof Date ? ts.toISOString() : String(ts),
            };
          }),
          10,
        );
      }

      const distanceKm = trip.total_distance_km ?? calculateRouteDistanceKm(points);
      const durationSec =
        trip.total_duration_seconds ??
        (trip.departed_at && trip.completed_at
          ? Math.max(0, Math.round((new Date(trip.completed_at).getTime() - new Date(trip.departed_at).getTime()) / 1000))
          : null);

      return {
        trip_id: trip.id,
        status: trip.status,
        departed_at: trip.departed_at,
        completed_at: trip.completed_at,
        total_distance_km: distanceKm,
        total_duration_seconds: durationSec,
        points,
      };
    });
  }

  async recordGpsPoint(principal: Principal, id: string, body: TripGpsPointDto) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      let query = tx.selectFrom('trips').select(['id', 'device_id', 'driver_id', 'status']).where('id', '=', id);
      if (principal.roleCode === 'driver') query = query.where('driver_id', '=', principal.userId);
      const trip = await query.executeTakeFirst();
      if (!trip) throw new ApiError('NOT_FOUND');
      if (trip.status !== 'in_transit') throw new ApiError('UNPROCESSABLE');

      const recordedAt = body.recorded_at ? new Date(body.recorded_at) : new Date();
      const lastPt = await tx.selectFrom('trip_gps_points')
        .select(['lat', 'lng'])
        .where('trip_id', '=', id)
        .orderBy('recorded_at', 'desc')
        .orderBy('id', 'desc')
        .limit(1)
        .executeTakeFirst();

      const movedKm = lastPt ? haversineDistanceKm(Number(lastPt.lat), Number(lastPt.lng), body.lat, body.lng) : Infinity;
      let saved = false;
      if (movedKm >= 0.01) {
        await tx.insertInto('trip_gps_points').values({
          trip_id: id,
          device_id: trip.device_id,
          lat: body.lat,
          lng: body.lng,
          temperature_c: body.temperature_c ?? null,
          recorded_at: recordedAt,
        }).execute();
        saved = true;
      }

      const existingState = await tx.selectFrom('device_latest_state')
        .select('device_id')
        .where('device_id', '=', trip.device_id)
        .executeTakeFirst();
      if (existingState) {
        await tx.updateTable('device_latest_state').set({
          gps_fix: true,
          lat: body.lat,
          lng: body.lng,
          temperature_c: body.temperature_c !== undefined ? body.temperature_c : undefined,
          last_received_at: recordedAt,
          last_fresh_sample_at: recordedAt,
          updated_at: new Date(),
        }).where('device_id', '=', trip.device_id).execute();
      } else {
        await tx.insertInto('device_latest_state').values({
          device_id: trip.device_id,
          gps_fix: true,
          lat: body.lat,
          lng: body.lng,
          temperature_c: body.temperature_c ?? null,
          last_received_at: recordedAt,
          last_fresh_sample_at: recordedAt,
          updated_at: new Date(),
        }).execute();
      }

      return { saved, deduplicated: !saved, lat: body.lat, lng: body.lng, recorded_at: recordedAt.toISOString() };
    });
  }
}
