import 'reflect-metadata';
import { beforeAll, afterAll, afterEach, describe, it, expect, jest } from '@jest/globals';
import { Logger, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parse } from 'dotenv';
import pg from 'pg';
import { ApiModule, configureApi } from '../libs/api/api.module.js';
import { TripsModule } from '../apps/api/src/trips/trips.module.js';

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: resolve('..', '.env') }), ApiModule, TripsModule] })
class EvaluationTestModule {}

jest.setTimeout(180000);
type Fixture = { id: string; device: string; boot: string; base: string; seq: number };
type Worker = { child: ChildProcess; records: Array<Record<string, unknown>>; errors: string[]; done: Promise<number | null> };
type Trip = { result: string | null; evaluation_version: number | null; version: number; evaluation_details: Record<string, unknown> };
// Captured from the real pre-migration-17 database, not inferred from the new code.
const ORIGINAL_DRIVER = ['alerts.acknowledge','alerts.read','delivery_proofs.read','delivery_proofs.upload','devices.read','gps.read','notifications.mark_read','notifications.read','profiles.read','profiles.update','relay.control','shipments.read','telemetry.read','trips.complete','trips.depart','trips.read','trips.update_notes','vehicles.read'];
const ORIGINAL_CUSTOMER = ['alerts.read','delivery_proofs.read','gps.read','notifications.mark_read','notifications.read','profiles.read','profiles.update','shipments.cancel','shipments.create','shipments.read','shipments.submit','shipments.update','telemetry.read','trips.read'];

describe('trip evaluation 3.6: real PostgreSQL, Auth, API and worker; controlled SQL fixtures', () => {
  const env = { ...parse(readFileSync('../.env')), ...process.env };
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10 });
  const query = (text: string, values: unknown[] = []) => pool.query(text, values);
  const fixtures: Fixture[] = []; const workers: Worker[] = [];
  const accounts: Record<string, { id: string; token: string }> = {};
  const originals = readdirSync('../supabase/migrations').filter(n => n.endsWith('.sql')).sort().slice(0,16)
    .map(name => ({ name, hash: createHash('sha256').update(execFileSync('git', ['show', `HEAD:supabase/migrations/${name}`])).digest('hex') }));
  let app: INestApplication | undefined; let base: string;
  const logger = { log: () => undefined, debug: () => undefined, verbose: () => undefined, warn: () => undefined, error: () => undefined };

  async function until(check: () => boolean | Promise<boolean>, timeout = 30000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await check()) return; await delay(25); }
    throw new Error('Evaluation observation timed out');
  }
  function start(once = true) {
    const child = spawn(process.execPath, [resolve('.test-dist/test/fixtures/trip-evaluation-worker.js'), ...(once ? ['--once'] : [])],
      { env, stdio: ['ignore','pipe','pipe'] });
    const w: Worker = { child, records: [], errors: [], done: new Promise(r => child.once('exit', r)) }; let tail = '';
    child.stdout!.on('data', b => { tail += String(b); const lines = tail.split('\n'); tail = lines.pop()!;
      for (const line of lines) { try { w.records.push(JSON.parse(line)); } catch { /* No payload/credential logging. */ } } });
    child.stderr!.on('data', b => w.errors.push(String(b)));
    workers.push(w); return w;
  }
  async function stop(w: Worker) { if (w.child.exitCode === null && w.child.signalCode === null) { w.child.kill(); await w.done; } }
  async function scan() { const w = start(); expect(await w.done).toBe(0); expect(w.errors).toEqual([]);
    expect(w.records.some(r => r.event === 'trip_evaluation_tick')).toBe(true); }
  async function fixture(duration = 600, start = 0, status = 'completed'): Promise<Fixture> {
    const id = randomUUID(), vehicle = randomUUID(), device = randomUUID(), shipment = randomUUID();
    const stamp = (await query(`select to_char(date_trunc('minute',now())-interval '1 day','YYYY-MM-DD"T"HH24:MI:SS"Z"') stamp`)).rows[0].stamp;
    await query('insert into public.vehicles(id,plate) values($1,$2)', [vehicle, `EV36-${vehicle}`]);
    await query('insert into public.devices(id,device_code,vehicle_id) values($1,$2,$3)', [device, `EV36-${device}`, vehicle]);
    await query('insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,$3,-22,-18,$4)', [shipment, accounts.customer.id, 'evaluation SQL fixture', status]);
    await query(`insert into public.trips(id,shipment_id,vehicle_id,device_id,driver_id,status,departed_at,completed_at)
      values($1,$2,$3,$4,$5,$6,case when $6<>'scheduled' then $7::timestamptz+$8*interval '1 second' end,
      case when $6='completed' then $7::timestamptz+$9*interval '1 second' end)`,
    [id, shipment, vehicle, device, accounts[status === 'scheduled' ? 'driver2' : 'driver'].id, status, stamp, start, duration]);
    const f = { id, device, boot: randomUUID(), base: stamp, seq: 0 }; fixtures.push(f); return f;
  }
  async function samples(f: Fixture, offsets: number[], options: { backfill?: boolean; quality?: string; assigned?: boolean; timed?: boolean } = {}) {
    const rows = offsets.map(offset => ({ id: randomUUID(), seq: ++f.seq, seconds: offset }));
    await query(`insert into public.telemetry_readings(message_id,device_id,trip_id,boot_id,sequence_no,monotonic_ms,
      measured_at_device,time_source,time_quality,received_at,is_backfill,temperature_c,sensor_status)
      select r.id,$2,$3,$4,r.seq,r.seq*15000,case when $8 then $5::timestamptz+r.seconds*interval '1 second' end,
        case when $8 then 'gps' else 'unknown' end,$6,now(),$7,-20,'{"temp":"ok"}'::jsonb
      from jsonb_to_recordset($1::jsonb) r(id uuid,seq bigint,seconds double precision)`,
    [JSON.stringify(rows),f.device,options.assigned === false ? null : f.id,f.boot,f.base,options.timed === false ? 'unknown' : options.quality ?? 'good',options.backfill ?? false,options.timed ?? true]);
  }
  async function rollups(f: Fixture, covered = 600) {
    await query(`with t as (select floor(extract(epoch from departed_at))::bigint s,
      floor(extract(epoch from completed_at))::bigint e from public.trips where id=$1), windows as (
      select m bucket,greatest(m,s) a,least(m+60,e) b,s from t cross join lateral generate_series(s/60*60,(e-1)/60*60,60::bigint) m where e>s
    ) insert into public.telemetry_rollups_minute(device_id,trip_id,minute_utc,window_seconds,covered_seconds,missing_seconds,sample_count,valid_sample_count)
      select $2,$1,to_timestamp(bucket),(b-a)::int,least(b-a,greatest(0,$3::bigint-(a-s)))::int,
      ((b-a)-least(b-a,greatest(0,$3::bigint-(a-s))))::int,0,0 from windows
      on conflict(device_id,trip_id,config_version_id,minute_utc) do update set covered_seconds=excluded.covered_seconds,missing_seconds=excluded.missing_seconds`, [f.id,f.device,covered]);
  }
  const normal = Array.from({ length: 40 }, (_, i) => i * 15);
  async function ready(covered = 600) { const f = await fixture(); await samples(f, normal); await rollups(f, covered); return f; }
  async function config(f: Fixture, status = 'approved') {
    await query(`insert into public.temperature_config_versions(device_id,trip_id,config_version_no,target_min,target_max,status,issued_at,issued_by)
      values($1,$2,1,-22,-18,$3,$4,$5)`, [f.device,f.id,status,f.base,accounts.admin.id]);
  }
  async function alert(f: Fixture, type: string, state = 'open', recovered = false) {
    await query(`insert into public.alerts(trip_id,device_id,type,status,opened_at,recovered_at,resolved_at,resolved_by,resolution_note)
      values($1,$2,$3,$4,now(),case when $5 then now() end,case when $4='resolved' then now() end,
      case when $4='resolved' then $6::uuid end,case when $4='resolved' then 'SQL fixture' end)`, [f.id,f.device,type,state,recovered,accounts.admin.id]);
  }
  const row = async (f: Fixture) => (await query('select * from public.trips where id=$1', [f.id])).rows[0] as Trip;
  const audit = async (f: Fixture) => (await query("select * from public.audit_logs where entity_id=$1 and action='trips.evaluate' order by id", [f.id])).rows;
  function request(f: Fixture, who = 'admin', version = 1, key: string | null = randomUUID()) {
    return fetch(`${base}/trips/${f.id}/evaluate`, { method: 'POST', headers: { Authorization: `Bearer ${accounts[who].token}`,
      'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) }, body: JSON.stringify({ version }) });
  }
  async function evaluate(f: Fixture) { const r = await request(f); expect(r.status).toBe(200); return await r.json() as Trip; }
  async function error(r: Response, status: number, code: string) { expect(r.status).toBe(status); expect((await r.json() as { error: { code: string } }).error.code).toBe(code); }

  beforeAll(async () => {
    const status = JSON.parse(execFileSync(process.execPath, [resolve('node_modules/supabase/dist/supabase.js'), 'status','--workdir','..','--output','json'],
      { encoding: 'utf8', stdio: ['ignore','pipe','pipe'] })) as { API_URL: string; SERVICE_ROLE_KEY: string; ANON_KEY: string };
    const auth = createClient(status.API_URL,status.SERVICE_ROLE_KEY,{ auth: { persistSession: false, autoRefreshToken: false } });
    const login = createClient(status.API_URL,status.ANON_KEY,{ auth: { persistSession: false, autoRefreshToken: false } });
    for (const role of ['admin','driver','customer','driver2']) {
      const email = `ev36-${randomUUID()}@example.test`, password = `Test-${randomUUID()}!`;
      const created = await auth.auth.admin.createUser({ email,password,email_confirm: true });
      if (created.error || !created.data.user) throw new Error('Auth fixture creation failed');
      const id = created.data.user.id;
      await query('insert into public.profiles(id,full_name,email) values($1,$2,$3)', [id,role,email]);
      await query("insert into public.account_access(user_id,role_id,status) select $1,id,'active' from public.roles where code=$2", [id,role === 'driver2' ? 'driver' : role]);
      const session = await login.auth.signInWithPassword({ email,password });
      if (session.error || !session.data.session) throw new Error('Auth fixture login failed');
      accounts[role] = { id,token: session.data.session.access_token };
    }
    Logger.overrideLogger(logger); app = await NestFactory.create(EvaluationTestModule, { logger }); configureApi(app);
    await app.listen(0,'127.0.0.1'); base = `${await app.getUrl()}/api/v1`;
  },60000);
  afterEach(async () => { await Promise.all(workers.map(stop)); await query("update public.trips set status='cancelled' where id=any($1::uuid[])", [fixtures.map(f => f.id)]); });
  afterAll(async () => { await Promise.all(workers.map(stop)); await app?.close(); Logger.overrideLogger(new Logger()); await pool.end(); });

  it('a: exactly 17 migrations; migration 17 is the sole approved addition', async () => {
    expect(readdirSync('../supabase/migrations').filter(n => n.endsWith('.sql'))).toHaveLength(17);
    expect((await query('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n).toBe(17);
    expect(readdirSync('../supabase/migrations').filter(n => n.endsWith('_trips_evaluate_permission.sql'))).toHaveLength(1);
  });
  it('b: 100% coverage, final sample, no violations passes at evaluation version 1', async () => {
    const f = await ready(); await config(f); await scan(); expect(await row(f)).toMatchObject({ result: 'pass', evaluation_version: 1,
      evaluation_details: { reason: 'coverage_ok', coverage_percent: 100, covered_seconds: 600, window_seconds: 600, largest_gap_seconds: 15, has_final_fresh_sample: true, config_present: true } });
  });
  it('c: 94% coverage is pending coverage_low', async () => { const f = await ready(564); expect(await evaluate(f)).toMatchObject({ result: 'pending_evaluation', evaluation_details: { reason: 'coverage_low',coverage_percent: 94 } }); });
  it('d: exactly 95% coverage passes', async () => { const f = await ready(570); expect(await evaluate(f)).toMatchObject({ result: 'pass',evaluation_details: { coverage_percent: 95,reason: 'coverage_ok' } }); });
  it('e1: a 301-second interior gap exceeds the limit', async () => { const f = await fixture(); await samples(f,[0,100,401,500,585]); await rollups(f); expect(await evaluate(f)).toMatchObject({ result: 'pending_evaluation',evaluation_details: { reason: 'gap_exceeded',largest_gap_seconds: 301 } }); });
  it('e2: an exactly 300-second gap does not exceed the limit', async () => { const f = await fixture(); await samples(f,[0,300,585]); await rollups(f); expect(await evaluate(f)).toMatchObject({ result: 'pass',evaluation_details: { largest_gap_seconds: 300 } }); });
  it('f: no sample in final 60 seconds prevents pass', async () => { const f = await fixture(); await samples(f,[0,100,200,300,400,539]); await rollups(f); expect(await evaluate(f)).toMatchObject({ result: 'pending_evaluation',evaluation_details: { reason: 'no_final_sample',has_final_fresh_sample: false } }); });
  it('g: recovered temp_high still fails', async () => { const f = await ready(); await alert(f,'temp_high','open',true); expect(await evaluate(f)).toMatchObject({ result: 'fail',evaluation_details: { reason: 'violation' } }); });
  it('h: resolved door_open still fails', async () => { const f = await ready(); await alert(f,'door_open','resolved'); expect(await evaluate(f)).toMatchObject({ result: 'fail',evaluation_details: { reason: 'violation' } }); });
  it('i: violation outranks insufficient coverage and missing samples', async () => { const f = await fixture(); await alert(f,'temp_low'); expect(await evaluate(f)).toMatchObject({ result: 'fail',evaluation_details: { reason: 'violation' } }); });
  it('j1: no configuration with complete evidence passes, config_present false', async () => { const f = await ready(); expect(await evaluate(f)).toMatchObject({ result: 'pass',evaluation_details: { reason: 'coverage_ok',config_present: false } }); });
  it('j2: no configuration and no valid samples yields insufficient_data', async () => { const f = await fixture(); await rollups(f); await samples(f,normal,{ quality: 'unknown' }); expect(await evaluate(f)).toMatchObject({ result: 'pending_evaluation',evaluation_details: { reason: 'insufficient_data',config_present: false } }); });
  it('k: assigned backfill fills final evidence, pending to pass, version 1 to 2 and audit', async () => {
    const f = await fixture(); await samples(f,[0,100,200,300,400,500]); await rollups(f);
    expect(await evaluate(f)).toMatchObject({ result: 'pending_evaluation',evaluation_version: 1,evaluation_details: { reason: 'no_final_sample' } });
    await samples(f,[585],{ backfill: true }); await scan(); expect(await row(f)).toMatchObject({ result: 'pass',evaluation_version: 2 });
    const records = await audit(f); expect(records).toHaveLength(2); expect(records[1].payload).toMatchObject({ previous_result: 'pending_evaluation',result: 'pass',evaluation_version: 2 });
  });
  it('l: fail never becomes pass on reevaluation even without remaining alert evidence', async () => {
    const f = await ready(); await query("update public.trips set result='fail',evaluation_version=1 where id=$1",[f.id]);
    expect(await evaluate(f)).toMatchObject({ result: 'fail',evaluation_version: 2,evaluation_details: { reason: 'violation' } });
  });
  it('m: a new violation changes pass to fail and increments evaluation_version', async () => {
    const f = await ready(); expect((await evaluate(f)).result).toBe('pass'); await alert(f,'temp_low');
    expect(await evaluate(f)).toMatchObject({ result: 'fail',evaluation_version: 2 });
  });
  it('n: real 60-second worker schedule evaluates pending/completed only', async () => {
    const complete = await ready(); const active = await fixture(600,0,'in_transit'); const scheduled = await fixture(600,0,'scheduled');
    const w = start(false); await until(() => w.records.some(r => r.event === 'trip_evaluation_tick'));
    expect((await row(complete)).result).toBe('pass');
    const later = await ready(); const begin = Date.now();
    await until(async () => (await row(later)).result === 'pass' && w.records.filter(r => r.event === 'trip_evaluation_tick').length >= 2,65000);
    expect(Date.now()-begin).toBeLessThanOrEqual(61000);
    const ticks = w.records.filter(r => r.event === 'trip_evaluation_tick'); expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(Date.parse(ticks[1].started_at as string)-Date.parse(ticks[0].started_at as string)).toBeGreaterThanOrEqual(59500);
    expect((await row(active)).evaluation_version).toBeNull(); expect((await row(scheduled)).evaluation_version).toBeNull();
    expect(w.records.filter(r => r.event === 'trip_evaluation_tick_failed')).toEqual([]); await stop(w);
  });
  it('o: both API and worker evaluations leave trips.version unchanged', async () => { const f = await ready(564); await evaluate(f); await scan(); expect(await row(f)).toMatchObject({ version: 1,evaluation_version: 2 }); });
  it('p1: admin receives 200 with result; driver and customer receive 403', async () => { const f = await ready(); expect((await evaluate(f)).result).toBe('pass'); for (const who of ['driver','customer']) await error(await request(f,who),403,'FORBIDDEN'); });
  it('p2: stale trips.version receives VERSION_CONFLICT 409 without evaluation', async () => { const f = await ready(); await error(await request(f,'admin',2),409,'VERSION_CONFLICT'); expect((await row(f)).evaluation_version).toBeNull(); });
  it('p3: a trip not completed receives UNPROCESSABLE 422', async () => { const f = await fixture(600,0,'in_transit'); await error(await request(f),422,'UNPROCESSABLE'); });
  it('q: replaying one Idempotency-Key increments evaluation_version exactly once', async () => { const f = await ready(); const key = randomUUID(); const first = await request(f,'admin',1,key); expect(first.status).toBe(200); const body = await first.json(); const second = await request(f,'admin',1,key); expect(second.status).toBe(200); expect(await second.json()).toEqual(body); expect((await row(f)).evaluation_version).toBe(1); expect(await audit(f)).toHaveLength(1); });
  it('r: evaluation_details has exactly the specified fields and values', async () => {
    const f = await ready(); await config(f,'sent'); const value = await evaluate(f);
    expect(value.evaluation_details).toEqual({ coverage_percent: 100,covered_seconds: 600,window_seconds: 600,
      duration_seconds: 600,covered_total: 600,largest_gap_seconds: 15,has_final_fresh_sample: true,config_present: true,
      alert_types_considered: ['temp_high','temp_low','door_open'],reason: 'coverage_ok' });
  });
  it('s: worker and API serialize without lost evaluation versions in 20 real concurrent runs', async () => {
    let passed = 0;
    for (let n=0;n<20;n++) {
      const f = await ready(540); const blocker = await pool.connect(); let w: Worker | undefined;
      try {
        await blocker.query('begin'); await blocker.query('select id from public.trips where id=$1 for no key update',[f.id]);
        w = start(); await until(() => w!.records.some(r => r.event === 'evaluation_ready'));
        const response = request(f);
        await until(async () => Number((await query(`select count(*) n from pg_stat_activity where wait_event_type='Lock'
          and pid<>pg_backend_pid() and query like '%for no key update%'`)).rows[0].n)>=2);
        await blocker.query('commit'); expect((await response).status).toBe(200); expect(await w.done).toBe(0); expect(w.errors).toEqual([]);
        expect(await row(f)).toMatchObject({ result: 'pending_evaluation',evaluation_version: 2,version: 1,evaluation_details: { reason: 'coverage_low' } });
        const records = await audit(f); expect(records).toHaveLength(2); expect(records.map(r => r.payload.evaluation_version)).toEqual([1,2]);
        passed++; await query("update public.trips set status='cancelled' where id=$1",[f.id]);
      } finally { await blocker.query('rollback'); blocker.release(); if(w) await stop(w); }
    }
    expect(passed).toBe(20); console.log(`s: ${passed}/20 real worker/API concurrency runs passed`);
  });
  it('t: evaluating one trip leaves another device and another trip unchanged', async () => { const first = await ready(); const second = await ready(); const before = await row(second); await evaluate(first); expect(await row(second)).toEqual(before); });
  it('u: migration files 1-16 have exact HEAD checksums; only 17 is new', () => {
    expect(originals).toHaveLength(16); for (const m of originals) expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${m.name}`)).digest('hex')).toBe(m.hash);
    expect(readdirSync('../supabase/migrations').filter(n => n.endsWith('.sql'))).toHaveLength(17);
  });
  it('permission: admin only; original driver 18 and customer 14 capability lists unchanged', async () => {
    const permissions = async (role: string) => (await query(`select p.code from public.roles r join public.role_permissions rp on rp.role_id=r.id
      join public.permissions p on p.id=rp.permission_id where r.code=$1 order by p.code`,[role])).rows.map(r => r.code);
    expect(await permissions('driver')).toEqual(ORIGINAL_DRIVER); expect(await permissions('customer')).toEqual(ORIGINAL_CUSTOMER);
    expect(await permissions('driver')).toHaveLength(18); expect(await permissions('customer')).toHaveLength(14);
    expect(await permissions('admin')).toContain('trips.evaluate'); expect(await permissions('admin')).toHaveLength(28);
  });
  it('migration 17 is idempotent and does not change existing role capabilities', async () => {
    const before = (await query('select * from public.role_permissions order by role_id,permission_id')).rows;
    const file = readdirSync('../supabase/migrations').find(n => n.endsWith('_trips_evaluate_permission.sql'))!;
    const db = await pool.connect(); try { await db.query(readFileSync(`../supabase/migrations/${file}`,'utf8')); await db.query(readFileSync(`../supabase/migrations/${file}`,'utf8')); } finally { db.release(); }
    expect((await query('select * from public.role_permissions order by role_id,permission_id')).rows).toEqual(before);
  });
  it('A: no rollups with valid samples is insufficient_data before gap/coverage checks', async () => { const f = await fixture(); await samples(f,[0]); expect(await evaluate(f)).toMatchObject({ result: 'pending_evaluation',evaluation_details: { reason: 'insufficient_data' } }); });
  it('C: fractional trip endpoints match summed rollup windows and coverage never exceeds 100%', async () => {
    const f = await fixture(60.1,0.9); await samples(f,[0.9,15.9,30.9,45.9]); await rollups(f,60);
    const value = await evaluate(f); const sum = Number((await query('select sum(window_seconds) n from public.telemetry_rollups_minute where trip_id=$1',[f.id])).rows[0].n);
    expect(sum).toBe(60); expect(value.evaluation_details).toMatchObject({ window_seconds: sum,duration_seconds: sum,covered_total: 60,coverage_percent: 100 });
    expect(value.evaluation_details.coverage_percent as number).toBeLessThanOrEqual(100);
  });
  it('D1: 301 seconds from departure to first sample is gap_exceeded', async () => { const f = await fixture(); await samples(f,[301,450,585]); await rollups(f); expect((await evaluate(f)).evaluation_details).toMatchObject({ largest_gap_seconds: 301,reason: 'gap_exceeded' }); });
  it('D2: 301 seconds from last sample to completion is gap_exceeded', async () => { const f = await fixture(); await samples(f,[0,150,299]); await rollups(f); expect((await evaluate(f)).evaluation_details).toMatchObject({ largest_gap_seconds: 301,reason: 'gap_exceeded' }); });
  it('F: 301-second gap and 90% coverage reports gap_exceeded before coverage_low', async () => { const f = await fixture(); await samples(f,[0,100,401,585]); await rollups(f,540); expect((await evaluate(f)).evaluation_details).toMatchObject({ coverage_percent: 90,largest_gap_seconds: 301,reason: 'gap_exceeded' }); });
  it('invalid quality, null time, unassigned backfill and out-of-trip samples cannot fill final evidence', async () => {
    const f = await fixture(); await samples(f,[0,100,200,300,400,500]); await rollups(f);
    await samples(f,[585],{ quality: 'unknown' }); await samples(f,[585],{ timed: false }); await samples(f,[585],{ backfill: true,assigned: false }); await samples(f,[-1,600,601]);
    expect((await evaluate(f)).evaluation_details).toMatchObject({ reason: 'no_final_sample',has_final_fresh_sample: false });
  });
  it('the final 60-second boundary is inclusive and sensor status is not an evaluation timing gate', async () => {
    const f = await fixture(); await samples(f,[0,100,200,300,400,540]); await rollups(f);
    await query("update public.telemetry_readings set sensor_status=null where trip_id=$1",[f.id]);
    expect((await evaluate(f)).result).toBe('pass');
  });
  it('connection_lost alone does not count as a thermal/door violation', async () => { const f = await ready(); await alert(f,'connection_lost'); expect((await evaluate(f)).result).toBe('pass'); });
  it('missing Idempotency-Key is rejected before any evaluation', async () => { const f = await ready(); await error(await request(f,'admin',1,null),400,'IDEMPOTENCY_KEY_REQUIRED'); expect((await row(f)).evaluation_version).toBeNull(); });
  it('worker does not automatically reevaluate final pass or fail results', async () => { const pass = await ready(); const fail = await ready(); await evaluate(pass); await alert(fail,'temp_high'); await evaluate(fail); await scan(); expect((await row(pass)).evaluation_version).toBe(1); expect((await row(fail)).evaluation_version).toBe(1); });
});
