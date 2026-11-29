import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Logger, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parse } from 'dotenv';
import { connectAsync, type MqttClient } from 'mqtt';
import pg from 'pg';
import { ApiModule, configureApi } from '../libs/api/api.module.js';
import { RelayCommandsModule } from '../apps/api/src/relay-commands/relay-commands.module.js';
import { TemperatureConfigsModule } from '../apps/api/src/temperature-configs/temperature-configs.module.js';

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: resolve('..', '.env') }), ApiModule, RelayCommandsModule, TemperatureConfigsModule] })
class RelayTestModule {}
type Fixture = { id: string; device: string; shipment: string; owner: string };
type Command = { command_id: string; status: string; manual_off_remaining_seconds: number };
const ORIGINAL_DRIVER_PERMISSIONS = [
  'shipments.read', 'trips.read', 'trips.depart', 'trips.complete', 'trips.update_notes',
  'delivery_proofs.read', 'delivery_proofs.upload', 'telemetry.read', 'gps.read', 'alerts.read',
  'alerts.acknowledge', 'vehicles.read', 'devices.read', 'profiles.read', 'profiles.update',
  'notifications.read', 'notifications.mark_read',
];

describe('relay commands 2.6 option B (real PostgreSQL/Auth, shared nonrefundable OFF budget)', () => {
  const env = { ...parse(readFileSync('../.env')), ...process.env };
  const db = new pg.Client({ connectionString: env.DATABASE_URL });
  let app: INestApplication | undefined; let base: string;
  let auth: SupabaseClient; let login: SupabaseClient;
  const prefix = `be26-${randomUUID().slice(0, 8)}`;
  const accounts: Record<string, { id: string; token: string }> = {};
  const fixtures: Fixture[] = []; const commands: Array<{ id: string; actor: string; trip: string; state: string }> = [];
  const logger = { log: () => undefined, debug: () => undefined, verbose: () => undefined, warn: () => undefined, error: () => undefined };

  async function account(name: string, role: string) {
    const email = `${prefix}-${randomUUID().slice(0, 8)}@example.test`; const password = `Test-${randomUUID()}!`;
    const created = await auth.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error || !created.data.user) throw new Error('Auth fixture creation failed');
    const id = created.data.user.id;
    await db.query('insert into public.profiles(id,full_name,email) values($1,$2,$3)', [id, name, email]);
    await db.query("insert into public.account_access(user_id,role_id,status) select $1,id,'active' from public.roles where code=$2", [id, role]);
    const result = await login.auth.signInWithPassword({ email, password });
    if (result.error || !result.data.session) throw new Error('Auth fixture login failed');
    accounts[name] = { id, token: result.data.session.access_token };
  }
  beforeAll(async () => {
    const status = JSON.parse(execFileSync(process.execPath, [resolve('node_modules/supabase/dist/supabase.js'),
      'status', '--workdir', '..', '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })) as {
        API_URL: string; SERVICE_ROLE_KEY: string; ANON_KEY: string;
      };
    auth = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    login = createClient(status.API_URL, status.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    await db.connect();
    for (const [name, role] of [['admin', 'admin'], ['customer', 'customer'], ['other', 'driver']]) await account(name, role);
    Logger.overrideLogger(logger);
    app = await NestFactory.create(RelayTestModule, { logger }); configureApi(app);
    await app.listen(0, '127.0.0.1'); base = `${await app.getUrl()}/api/v1`;
  }, 60000);
  afterAll(async () => {
    await app?.close(); Logger.overrideLogger(new Logger()); await db.end();
    // Do not delete append-only audit data. npm test runs this suite after core
    // and before the seed reset that clears all fixtures and restores demo data.
  });

  function request(path: string, who = 'admin', method = 'GET', body?: unknown, key: string | null = randomUUID()) {
    return fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${accounts[who].token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(key ? { 'Idempotency-Key': key } : {}),
    }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  }
  async function error(response: Response, status: number, code: string, remaining?: number) {
    expect(response.status).toBe(status);
    const body = await response.json() as { error: { code: string; message: string; details: unknown; request_id: string } };
    expect(Object.keys(body)).toEqual(['error']); expect(Object.keys(body.error).sort()).toEqual(['code', 'details', 'message', 'request_id']);
    expect(body.error.code).toBe(code); expect(typeof body.error.message).toBe('string');
    expect(body.error.request_id).toBe(response.headers.get('X-Request-Id')); expect(body.error.request_id).toBeTruthy();
    expect(JSON.stringify(body)).not.toMatch(/SQL|23505|23514|constraint|stack|device_commands|audit_logs/);
    if (remaining !== undefined) expect(body.error.details).toEqual({ remaining_seconds: remaining });
    else if (code !== 'VERSION_CONFLICT') expect(body.error.details).toBeNull();
    return body.error;
  }
  async function fixture(options: { state?: string; used?: number; code?: string; fresh?: boolean } = {}): Promise<Fixture> {
    const owner = `driver-${fixtures.length}`; await account(owner, 'driver');
    let row = options.code ? (await db.query('select id,vehicle_id from public.devices where device_code=$1', [options.code])).rows[0] : undefined;
    if (!row) {
      const vehicle = randomUUID(); const device = randomUUID();
      await db.query('insert into public.vehicles(id,plate,temp_capacity_min,temp_capacity_max) values($1,$2,-25,-15)', [vehicle, `${prefix}-${vehicle}`]);
      await db.query('insert into public.devices(id,device_code,vehicle_id) values($1,$2,$3)', [device, options.code ?? `${prefix}-${device}`, vehicle]);
      row = { id: device, vehicle_id: vehicle };
    }
    const id = randomUUID(); const shipment = randomUUID(); const state = options.state ?? 'in_transit';
    await db.query('insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,$3,-20,-18,$4)', [shipment, accounts.customer.id, prefix, state]);
    await db.query(`insert into public.trips(id,shipment_id,vehicle_id,driver_id,device_id,status,manual_off_issued_seconds,departed_at,completed_at)
      values($1,$2,$3,$4,$5,$6,$7,now()-interval '1 hour',case when $6='completed' then now() else null end)`, [id, shipment, row.vehicle_id, accounts[owner].id, row.id, state, options.used ?? 0]);
    const result = { id, shipment, device: row.id as string, owner }; fixtures.push(result);
    if (options.fresh !== false) await telemetry(result);
    return result;
  }
  async function telemetry(f: Fixture, age = 0) {
    await db.query(`insert into public.device_latest_state(device_id,last_fresh_sample_at,last_received_at,updated_at)
      values($1,clock_timestamp()-$2*interval '1 second',now(),now()) on conflict(device_id) do update set
      last_fresh_sample_at=excluded.last_fresh_sample_at,last_received_at=excluded.last_received_at,updated_at=excluded.updated_at`, [f.device, age]);
  }
  async function send(f: Fixture, who = 'admin', extra: Record<string, unknown> = {}, key = randomUUID()) {
    const response = await request(`/trips/${f.id}/commands`, who, 'POST', { state: 'off', duration_seconds: 600, version: 1, ...extra }, key);
    expect(response.status).toBe(202); const command = await response.json() as Command;
    commands.push({ id: command.command_id, actor: accounts[who].id, trip: f.id, state: (extra.state as string | undefined) ?? 'off' });
    return command;
  }
  async function finish(commandId: string, state = 'acked_applied', reason: string | null = null) {
    await db.query('update public.device_commands set status=$2,failure_reason=$3 where command_id=$1', [commandId, state, reason]);
  }
  async function budget(f: Fixture) {
    return (await db.query('select manual_off_issued_seconds,version from public.trips where id=$1', [f.id])).rows[0];
  }

  it('a,q: 13 migrations applied; option B adds exactly relay.control to original driver capabilities', async () => {
    expect((await db.query('select count(*)::int as n from supabase_migrations.schema_migrations')).rows[0].n).toBe(13);
    const permissions = (await db.query(`select p.code from public.role_permissions rp join public.roles r on r.id=rp.role_id
      join public.permissions p on p.id=rp.permission_id where r.code='driver' order by p.code`)).rows.map(row => row.code);
    expect(permissions).toEqual([...ORIGINAL_DRIVER_PERMISSIONS, 'relay.control'].sort());
    expect((await db.query(`select count(*)::int as n from public.role_permissions rp join public.roles r on r.id=rp.role_id
      join public.permissions p on p.id=rp.permission_id where r.code='driver' and p.code='relay.control'`)).rows[0].n).toBe(1);
  });
  it('b: admin OFF 600 allocates shared budget and commits the queued wire command/outbox/audits', async () => {
    const f = await fixture(); const result = await send(f);
    expect(result).toMatchObject({ status: 'queued', manual_off_remaining_seconds: 600 });
    expect(await budget(f)).toEqual({ manual_off_issued_seconds: 600, version: 1 });
    const command = (await db.query('select * from public.device_commands where command_id=$1', [result.command_id])).rows[0];
    expect(command).toMatchObject({ type: 'set_relay_manual', state: 'off', duration_seconds: 600, trip_id: f.id, device_id: f.device, status: 'queued', issued_by: accounts.admin.id, config_version_id: null });
    expect(command.expires_at.getTime() - command.issued_at.getTime()).toBe(30000);
    expect(command.payload).toEqual({ schema_version: 1, command_id: result.command_id, type: 'set_relay_manual', state: 'off', duration_seconds: 600,
      issued_at: command.issued_at.toISOString(), expires_at: command.expires_at.toISOString() });
    expect((await db.query("select topic,status,payload from public.outbox_events where payload->>'command_id'=$1", [result.command_id])).rows).toEqual([
      { topic: 'device_command.enqueued', status: 'pending', payload: { command_id: result.command_id, device_id: f.device } },
    ]);
  });
  it('c: assigned driver ON does not change an existing admin OFF allocation', async () => {
    const f = await fixture(); const off = await send(f); await finish(off.command_id);
    const on = await send(f, f.owner, { state: 'on' });
    expect(on.manual_off_remaining_seconds).toBe(600); expect(await budget(f)).toEqual({ manual_off_issued_seconds: 600, version: 1 });
    expect((await db.query('select issued_by from public.device_commands where command_id=$1', [on.command_id])).rows[0].issued_by).toBe(accounts[f.owner].id);
  });
  it('d: driver OFF 600+600 uses 1200; extra OFF and OFF1800 return exact remaining budget', async () => {
    const f = await fixture(); const first = await send(f, f.owner); await finish(first.command_id);
    expect((await send(f, f.owner)).manual_off_remaining_seconds).toBe(0);
    await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'off', duration_seconds: 900, version: 1 }), 409, 'CONFLICT', 0);
    expect((await budget(f)).manual_off_issued_seconds).toBe(1200);
    const unused = await fixture();
    await error(await request(`/trips/${unused.id}/commands`, 'admin', 'POST', { state: 'off', duration_seconds: 1800, version: 1 }), 409, 'CONFLICT', 1200);
    expect((await budget(unused)).manual_off_issued_seconds).toBe(0);
    expect((await db.query('select id from public.device_commands where trip_id=$1', [unused.id])).rowCount).toBe(0);
  }, 15000);
  it.each([['acked_rejected', null], ['timed_out', 'expired'], ['failed', 'publish_failed']])('e: %s does not refund the OFF allocation', async (state, reason) => {
    const f = await fixture(); const command = await send(f, f.owner); await finish(command.command_id, state!, reason);
    expect((await budget(f)).manual_off_issued_seconds).toBe(600);
    const response = await request(`/trips/${f.id}/commands`, f.owner); expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ manual_off_issued_seconds: 600, manual_off_remaining_seconds: 600 });
  });
  it('f: concurrent admin/driver OFF900 share the lock and cannot allocate 1800', async () => {
    const f = await fixture();
    const results = await Promise.all(['admin', f.owner].map(who => request(`/trips/${f.id}/commands`, who, 'POST', { state: 'off', duration_seconds: 900, version: 1 })));
    expect(results.map(r => r.status).sort()).toEqual([202, 409]);
    await error(results.find(r => r.status === 409)!, 409, 'CONFLICT', 300);
    const saved = await results.find(r => r.status === 202)!.json() as Command;
    const record = (await db.query('select issued_by from public.device_commands where command_id=$1', [saved.command_id])).rows[0];
    commands.push({ id: saved.command_id, actor: record.issued_by, trip: f.id, state: 'off' });
    expect(await budget(f)).toEqual({ manual_off_issued_seconds: 900, version: 1 });
    expect((await db.query('select id from public.device_commands where trip_id=$1', [f.id])).rowCount).toBe(1);
  });
  it('g: queued/sent command blocks the next command; applied command releases the slot', async () => {
    const f = await fixture(); const first = await send(f, f.owner, { state: 'on' });
    for (const state of ['queued', 'sent']) {
      await finish(first.command_id, state);
      await error(await request(`/trips/${f.id}/commands`, 'admin', 'POST', { state: 'on', duration_seconds: 600, version: 1 }), 409, 'CONFLICT');
    }
    await finish(first.command_id); expect((await send(f, f.owner, { state: 'on' })).status).toBe('queued');
  });
  it.each(['scheduled', 'completed', 'cancelled'])('h: %s trip rejects relay commands', async state => {
    const f = await fixture({ state });
    await error(await request(`/trips/${f.id}/commands`, 'admin', 'POST', { state: 'off', version: 1 }), 422, 'UNPROCESSABLE');
  });
  it('i: absent or stale sensor sample rejects commands even with a recent receipt', async () => {
    const f = await fixture({ fresh: false });
    await error(await request(`/trips/${f.id}/commands`, 'admin', 'POST', { state: 'on', version: 1 }), 422, 'UNPROCESSABLE');
    await telemetry(f, 61);
    await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'on', version: 1 }), 422, 'UNPROCESSABLE');
  });
  it('j: other driver gets 404; customer POST gets 403', async () => {
    const f = await fixture();
    await error(await request(`/trips/${f.id}/commands`, 'other', 'POST', { state: 'on', version: 1 }), 404, 'NOT_FOUND');
    await error(await request(`/trips/${f.id}/commands`, 'customer', 'POST', { state: 'on', version: 1 }), 403, 'FORBIDDEN');
  });
  it('k: stale trip version is rejected; successful commands do not increment it', async () => {
    const f = await fixture();
    const stale = await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'on', version: 9 }), 409, 'VERSION_CONFLICT');
    expect(stale.details).toEqual({ current_version: 1 });
    await send(f, f.owner); expect((await budget(f)).version).toBe(1);
  });
  it('l: GET lists own relay commands and budget; no extra driver privileges appear', async () => {
    const f = await fixture(); const command = await send(f, f.owner);
    for (const who of ['admin', f.owner]) {
      const response = await request(`/trips/${f.id}/commands`, who); expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ manual_off_issued_seconds: 600, manual_off_remaining_seconds: 600,
        commands: [{ command_id: command.command_id, state: 'off', duration_seconds: 600, status: 'queued', failure_reason: null }] });
      expect((await request(`/device-commands/${command.command_id}`, who)).status).toBe(200);
    }
    for (const who of ['other', 'customer']) {
      await error(await request(`/trips/${f.id}/commands`, who), 404, 'NOT_FOUND');
      await error(await request(`/device-commands/${command.command_id}`, who), 404, 'NOT_FOUND');
    }
    await error(await request(`/trips/${f.id}/temperature-configs`, f.owner, 'POST', { version: 1, target_min: -20, target_max: -18 }), 403, 'FORBIDDEN');
    for (const table of ['trips', 'device_commands', 'outbox_events', 'audit_logs']) expect((await db.query("select has_table_privilege('authenticated',$1,'INSERT,UPDATE,DELETE') as allowed", [`public.${table}`])).rows[0].allowed).toBe(false);
  });
  it('m: same key replays one command and one budget allocation', async () => {
    const f = await fixture(); const key = randomUUID(); const first = await send(f, f.owner, {}, key);
    const replay = await send(f, f.owner, {}, key); expect(replay).toEqual(first);
    expect(await budget(f)).toEqual({ manual_off_issued_seconds: 600, version: 1 });
    expect((await db.query('select id from public.device_commands where trip_id=$1', [f.id])).rowCount).toBe(1);
    expect((await db.query("select id from public.outbox_events where payload->>'command_id'=$1", [first.command_id])).rowCount).toBe(1);
    expect((await db.query("select id from public.audit_logs where action='trips.allocate_manual_off' and entity_id=$1", [f.id])).rowCount).toBe(1);
  });
  it('default 600 and ON1800 are valid, including when the OFF budget is exhausted', async () => {
    const f = await fixture({ used: 1200 });
    const response = await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'on', version: 1 }); expect(response.status).toBe(202);
    const first = await response.json() as Command; commands.push({ id: first.command_id, actor: accounts[f.owner].id, trip: f.id, state: 'on' });
    expect((await db.query('select duration_seconds from public.device_commands where command_id=$1', [first.command_id])).rows[0].duration_seconds).toBe(600);
    await finish(first.command_id); expect((await send(f, f.owner, { state: 'on', duration_seconds: 1800 })).manual_off_remaining_seconds).toBe(0);
    expect((await budget(f)).manual_off_issued_seconds).toBe(1200);
  });
  it('p: invalid state/duration, missing version/key and unknown fields use safe standard errors', async () => {
    const f = await fixture();
    for (const duration_seconds of [0, 1801, 1.5, '600', null]) await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'on', duration_seconds, version: 1 }), 400, 'VALIDATION_FAILED');
    for (const body of [{ state: 'bad', version: 1 }, { state: 'on' }, { state: 'on', version: 1, type: 'set_target_range' }]) await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', body), 400, 'VALIDATION_FAILED');
    await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'on', version: 1 }, null), 400, 'IDEMPOTENCY_KEY_REQUIRED');
  });
  it('late DB failure rolls back command, outbox, budget and audits; same-key retry succeeds', async () => {
    const f = await fixture(); const key = randomUUID();
    await db.query(`alter table public.audit_logs add constraint be26_atomic_failure check(actor_id <> '${accounts[f.owner].id}'::uuid or action <> 'outbox_events.create') not valid`);
    try { await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'off', duration_seconds: 600, version: 1 }, key), 500, 'INTERNAL'); }
    finally { await db.query('alter table public.audit_logs drop constraint be26_atomic_failure'); }
    expect(await budget(f)).toEqual({ manual_off_issued_seconds: 0, version: 1 });
    expect((await db.query('select id from public.device_commands where trip_id=$1', [f.id])).rowCount).toBe(0);
    expect((await db.query("select id from public.outbox_events where payload->>'device_id'=$1", [f.device])).rowCount).toBe(0);
    expect((await db.query('select id from public.audit_logs where actor_id=$1', [accounts[f.owner].id])).rowCount).toBe(0);
    expect((await send(f, f.owner, {}, key)).manual_off_remaining_seconds).toBe(600);
  });
  it('a queued temperature command occupies the same device slot; superseded OFF is not refunded', async () => {
    const f = await fixture(); const off = await send(f, f.owner);
    const config = await request(`/trips/${f.id}/temperature-configs`, 'admin', 'POST', { version: 1, target_min: -20, target_max: -18 }); expect(config.status).toBe(201);
    expect((await db.query('select failure_reason from public.device_commands where command_id=$1', [off.command_id])).rows[0].failure_reason).toBe('superseded_command');
    expect((await budget(f)).manual_off_issued_seconds).toBe(600);
    await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'on', version: 1 }), 409, 'CONFLICT');
    const listing = await request(`/trips/${f.id}/commands`, f.owner); expect(listing.status).toBe(200);
    expect((await listing.json()).commands).toHaveLength(1);
  });
  it('inactive assigned driver is rejected by the per-request account guard', async () => {
    const f = await fixture(); await db.query("update public.account_access set status='suspended' where user_id=$1", [accounts[f.owner].id]);
    try { await error(await request(`/trips/${f.id}/commands`, f.owner, 'POST', { state: 'on', version: 1 }), 403, 'ACCOUNT_INACTIVE'); }
    finally { await db.query("update public.account_access set status='active' where user_id=$1", [accounts[f.owner].id]); }
  });
  it('n: real subscriber observes no relay publish; command/outbox stay queued/pending', async () => {
    const secret = parse(readFileSync('secrets/devices/SIM-01.env')); let observer: MqttClient | undefined; let f: Fixture | undefined;
    try {
      observer = await connectAsync('mqtts://127.0.0.1:8883', { username: 'SIM-01', password: secret.DEVICE_PASSWORD,
        ca: readFileSync('infra/mosquitto/certs/ca.crt'), rejectUnauthorized: true, reconnectPeriod: 0, connectTimeout: 3000, protocolVersion: 5 });
      const seen: string[] = []; observer.on('message', (_, payload) => seen.push(payload.toString()));
      const granted = await observer.subscribeAsync('devices/SIM-01/commands'); expect(granted[0].qos).toBeLessThan(128);
      // The preceding temperature suite also observes SIM-01 and leaves its
      // command queued after cancelling the fixture trip. Release only those
      // cancelled test fixtures; this is setup, not an outbox worker.
      await db.query(`update public.device_commands c set status='failed',failure_reason='publish_failed'
        from public.trips t, public.shipments s, public.devices d
        where c.trip_id=t.id and t.shipment_id=s.id and c.device_id=d.id
          and d.device_code='SIM-01' and t.status='cancelled'
          and (s.product_type like 'be25-%' or s.product_type like 'be26-%')
          and c.status in ('queued','sent')`);
      f = await fixture({ code: 'SIM-01' }); const command = await send(f, f.owner);
      await delay(300); expect(seen.some(message => message.includes(command.command_id))).toBe(false);
      expect((await db.query('select status from public.device_commands where command_id=$1', [command.command_id])).rows[0].status).toBe('queued');
      expect((await db.query("select status,attempts from public.outbox_events where payload->>'command_id'=$1", [command.command_id])).rows).toEqual([{ status: 'pending', attempts: 0 }]);
      expect((await db.query('select id from public.device_command_attempts where command_id=(select id from public.device_commands where command_id=$1)', [command.command_id])).rowCount).toBe(0);
    } finally {
      await observer?.endAsync(true);
      if (f) { await db.query("update public.trips set status='cancelled' where id=$1", [f.id]); await db.query("update public.shipments set status='cancelled' where id=$1", [f.shipment]); }
    }
  }, 15000);
  it('o: all successful relay/outbox/budget writes have the correct entity and actor', async () => {
    for (const command of commands) {
      const created = (await db.query("select entity,actor_id,payload from public.audit_logs where action='device_commands.create_relay' and entity_id=$1", [command.id])).rows;
      expect(created).toHaveLength(1); expect(created[0]).toMatchObject({ entity: 'device_commands', actor_id: command.actor, payload: { trip_id: command.trip } });
      const allocation = (await db.query("select entity,entity_id,actor_id from public.audit_logs where action='trips.allocate_manual_off' and payload->>'command_id'=$1", [command.id])).rows;
      if (command.state === 'off') expect(allocation).toEqual([{ entity: 'trips', entity_id: command.trip, actor_id: command.actor }]);
      else expect(allocation).toHaveLength(0);
      expect((await db.query("select actor_id from public.audit_logs where action='outbox_events.create' and payload->>'command_id'=$1", [command.id])).rows).toEqual([{ actor_id: command.actor }]);
    }
  });
});
