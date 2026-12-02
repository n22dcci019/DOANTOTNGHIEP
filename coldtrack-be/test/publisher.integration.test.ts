import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { Logger, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parse } from 'dotenv';
import { connectAsync, type MqttClient } from 'mqtt';
import pg from 'pg';
import { ApiModule, configureApi } from '../libs/api/api.module.js';
import { RelayCommandsModule } from '../apps/api/src/relay-commands/relay-commands.module.js';
import { TemperatureConfigsModule } from '../apps/api/src/temperature-configs/temperature-configs.module.js';
import { Publisher, publisherTransport } from '../apps/worker/src/publisher.js';

jest.setTimeout(65000);
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: resolve('../.env') }), ApiModule, RelayCommandsModule, TemperatureConfigsModule] })
class PublisherTestModule {}

describe('publisher 2.7 (real PostgreSQL/Auth/Mosquitto TLS)', () => {
  const env = { ...parse(readFileSync('../.env')), ...process.env };
  const svc = parse(readFileSync('secrets/services/svc-publisher.env'));
  const ca = readFileSync('infra/mosquitto/certs/ca.crt');
  const workerEnv = { ...env, ...svc, MQTT_URL: 'mqtts://127.0.0.1:8883', MQTT_CA_FILE: resolve('infra/mosquitto/certs/ca.crt') };
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 6 });
  const prefix = `be27-${randomUUID().slice(0,8)}`;
  const workers: ChildProcess[] = []; const logs: string[] = []; const clients: MqttClient[] = [];
  const messages: Array<{ command_id: string; [key: string]: unknown }> = [];
  const fixtureTrips: string[] = []; let app: INestApplication; let base: string; let token: string;
  let admin: string; let customer: string;
  const migrationDir = '../supabase/migrations';
  const hashes = () => readdirSync(migrationDir).filter(name => name.endsWith('.sql')).map(name =>
    [name, createHash('sha256').update(readFileSync(`${migrationDir}/${name}`)).digest('hex')]);
  const beforeHashes = hashes();
  const docker = (...args: string[]) => execFileSync('docker', ['compose', ...args], { stdio: ['ignore','pipe','pipe'], timeout: 20000 });
  async function until(check: () => Promise<boolean> | boolean, timeout = 5000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await check()) return; await delay(50); }
    throw new Error('Timed out waiting for observable publisher state');
  }
  async function observer() {
    const secret = parse(readFileSync('secrets/devices/SIM-01.env'));
    const client = await connectAsync('mqtts://127.0.0.1:8883', { ca, rejectUnauthorized: true, username: 'SIM-01',
      password: secret.DEVICE_PASSWORD, protocolVersion: 5, reconnectPeriod: 0, connectTimeout: 2000 });
    clients.push(client); client.on('error', () => undefined);
    client.on('message', (_, payload, packet) => {
      const value = JSON.parse(payload.toString()); messages.push(value);
      expect(packet.retain).toBe(false); expect(packet.qos).toBe(1);
    });
    await client.subscribeAsync('devices/SIM-01/commands', { qos: 1 }); return client;
  }
  function start() {
    const child = spawn(process.execPath, [resolve('.test-dist/apps/worker/src/main.js')], { env: workerEnv, stdio: ['ignore','pipe','pipe'] });
    child.stdout?.on('data', value => logs.push(String(value))); child.stderr?.on('data', value => logs.push(String(value)));
    workers.push(child); return child;
  }
  async function stopWorkers() {
    await Promise.all(workers.splice(0).map(child => new Promise<void>(resolve => {
      if (child.exitCode !== null || child.signalCode !== null) return resolve();
      child.once('exit', () => resolve()); child.kill();
    })));
  }
  async function state(id: string) { return (await pool.query('select * from public.device_commands where command_id=$1', [id])).rows[0]; }
  async function attempts(id: string) { return (await pool.query(`select a.* from public.device_command_attempts a join public.device_commands c on c.id=a.command_id
    where c.command_id=$1 order by a.attempt_no`, [id])).rows; }
  async function outbox(id: string) { return (await pool.query("select * from public.outbox_events where topic='device_command.enqueued' and payload->>'command_id'=$1", [id])).rows[0]; }
  async function fixture(code = 'SIM-01') {
    expect(['SIM-01','SIM-02','SIM-03']).toContain(code);
    const device = (await pool.query('select id,vehicle_id from public.devices where device_code=$1 and is_simulated=true', [code])).rows[0];
    const driver = (await pool.query(`select a.user_id from public.account_access a join public.roles r on r.id=a.role_id
      where r.code='driver' and a.status='active' and not exists(select 1 from public.trips t
        where t.driver_id=a.user_id and t.status in ('scheduled','in_transit')) limit 1`)).rows[0].user_id;
    const shipment = randomUUID(); const trip = randomUUID();
    await pool.query("insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,$3,-20,-18,'in_transit')", [shipment,customer,prefix]);
    await pool.query(`insert into public.trips(id,shipment_id,vehicle_id,device_id,driver_id,status,departed_at)
      values($1,$2,$3,$4,$5,'in_transit',now())`, [trip,shipment,device.vehicle_id,device.id,driver]);
    fixtureTrips.push(trip);
    await pool.query(`insert into public.device_latest_state(device_id,last_fresh_sample_at,last_received_at,updated_at) values($1,clock_timestamp(),now(),now())
      on conflict(device_id) do update set last_fresh_sample_at=clock_timestamp()`, [device.id]);
    return { trip, device: device.id as string };
  }
  async function create(f: { trip: string }, type: 'relay' | 'config' = 'relay') {
    const response = await fetch(`${base}/trips/${f.trip}/${type === 'relay' ? 'commands' : 'temperature-configs'}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type':'application/json','Idempotency-Key':randomUUID() },
      body: JSON.stringify(type === 'relay' ? {version:1,state:'off',duration_seconds:600} : {version:1,target_min:-20,target_max:-18}),
    });
    expect(response.status).toBe(type === 'relay' ? 202 : 201);
    return await response.json() as { command_id: string; id?: string; config_version_no?: number };
  }
  beforeAll(async () => {
    const status = JSON.parse(execFileSync(process.execPath, [resolve('node_modules/supabase/dist/supabase.js'),'status','--workdir','..','--output','json'], { encoding:'utf8',stdio:['ignore','pipe','pipe'] }));
    const credentials = parse(readFileSync('.env.local'));
    const auth = createClient(status.API_URL, status.ANON_KEY, { auth: {persistSession:false,autoRefreshToken:false} });
    const signed = await auth.auth.signInWithPassword({email:credentials.DEMO_ADMIN_EMAIL,password:credentials.DEMO_ADMIN_PASSWORD});
    if (signed.error || !signed.data.session) throw new Error('Local demo admin sign-in failed');
    token = signed.data.session.access_token; admin = signed.data.user.id;
    customer = (await pool.query("select a.user_id from public.account_access a join public.roles r on r.id=a.role_id where r.code='customer' and a.status='active' limit 1")).rows[0].user_id;
    Logger.overrideLogger(false);
    app = await NestFactory.create(PublisherTestModule, {logger:false}); configureApi(app); await app.listen(0,'127.0.0.1'); base=`${await app.getUrl()}/api/v1`;
  });
  afterEach(async () => {
    await stopWorkers();
    await Promise.all(clients.splice(0).map(client => client.endAsync(true)));
    // Fixture lifecycle only; no ACK ingest, refunds, or deletion of audit data.
    await pool.query(`update public.device_commands set status='failed',failure_reason='internal_error' where trip_id=any($1::uuid[]) and status in ('queued','sent')`,[fixtureTrips]);
    await pool.query("update public.trips set status='cancelled' where id=any($1::uuid[])",[fixtureTrips]);
    await pool.query("update public.shipments set status='cancelled' where id in(select shipment_id from public.trips where id=any($1::uuid[]))",[fixtureTrips]);
  });
  afterAll(async () => { await stopWorkers(); await app?.close(); Logger.overrideLogger(new Logger()); await pool.end(); });

  it('a,r: 17 migrations, checksums unchanged during publisher tests', async () => {
    expect((await pool.query('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n).toBe(17);
    expect(beforeHashes).toHaveLength(17); expect(hashes()).toEqual(beforeHashes);
  });
  it('b,c: API config reaches SIM-01 over TLS within 3s, with durable attempt and published outbox', async () => {
    await observer(); const f=await fixture(); const config=await create(f,'config');
    expect((await outbox(config.command_id)).status).toBe('pending');
    const queued=await state(config.command_id); const at=Date.now(); start();
    await until(async () => (await state(config.command_id)).status==='sent',3000);
    expect(Date.now()-at).toBeLessThan(3000);
    await until(() => messages.some(m=>m.command_id===config.command_id));
    expect(messages.find(m=>m.command_id===config.command_id)).toEqual(queued.payload);
    expect(messages.find(m=>m.command_id===config.command_id)?.config_version_no).toBe(config.config_version_no);
    expect((await attempts(config.command_id)).map(a=>[a.attempt_no,a.result,a.sent_at instanceof Date])).toEqual([[1,'published',true]]);
    expect((await outbox(config.command_id)).status).toBe('published');
  });
  it('d,e: exact relay delivery, SIM-02 payload absent on SIM-01', async () => {
    await observer(); const one=await create(await fixture()); const two=await create(await fixture('SIM-02'));
    const payload=(await state(one.command_id)).payload; start();
    await until(async()=> (await state(two.command_id)).status==='sent');
    await until(()=>messages.some(m=>m.command_id===one.command_id)); await delay(250);
    expect(messages.find(m=>m.command_id===one.command_id)).toEqual(payload);
    expect(messages.some(m=>m.command_id===two.command_id)).toBe(false);
  });
  it.each(['failed','timed_out'])('f: %s is skipped, with no publish or attempt', async status => {
    await observer(); const f=await fixture(); const command=await create(f);
    await pool.query('update public.device_commands set status=$2,failure_reason=$3 where command_id=$1',[command.command_id,status,status==='failed'?'superseded_command':'expired']);
    start(); await until(async()=> (await outbox(command.command_id)).status==='published');
    expect((await outbox(command.command_id)).last_error).toMatch(/^skip:/);
    expect(await attempts(command.command_id)).toHaveLength(0); expect(messages.some(m=>m.command_id===command.command_id)).toBe(false);
  });
  it('g,l,o,p: restart after unsent expiry never sends; late ACK is history only', async () => {
    await observer(); const f=await fixture(); const command=await create(f); const initial=await state(command.command_id);
    await delay(Math.max(0,initial.expires_at.getTime()-Date.now()+150)); start();
    await until(async()=> (await state(command.command_id)).status==='timed_out');
    expect((await state(command.command_id)).failure_reason).toBe('expired'); expect(await attempts(command.command_id)).toHaveLength(0);
    expect(messages.some(m=>m.command_id===command.command_id)).toBe(false);
    await pool.query(`insert into public.device_command_acks(ack_id,command_id,device_id,result,received_at) values($1,$2,$3,'applied',now())`,[randomUUID(),initial.id,initial.device_id]);
    await stopWorkers(); start(); await delay(1200);
    expect((await state(command.command_id)).status).toBe('timed_out');
    expect((await pool.query('select id from public.device_command_acks where command_id=$1',[initial.id])).rowCount).toBe(1);
    expect((await pool.query('select manual_off_issued_seconds n from public.trips where id=$1',[f.trip])).rows[0].n).toBe(600);
  },40000);
  it('h,i,n: sent relay and config expire without ACK; config fails, budget stays allocated, no new command', async () => {
    await observer(); const f=await fixture(); const relay=await create(f); const config=await create(await fixture('SIM-02'),'config');
    start(); await until(async()=> (await state(relay.command_id)).status==='sent' && (await state(config.command_id)).status==='sent');
    const deadline=(await state(config.command_id)).expires_at; await delay(Math.max(0,deadline.getTime()-Date.now()+100));
    await until(async()=> (await state(relay.command_id)).status==='timed_out' && (await state(config.command_id)).status==='timed_out');
    expect((await pool.query('select status,failure_reason from public.temperature_config_versions where id=$1',[config.id])).rows[0]).toEqual({status:'failed',failure_reason:'expired'});
    expect((await pool.query('select manual_off_issued_seconds n from public.trips where id=$1',[f.trip])).rows[0].n).toBe(600);
    expect((await attempts(relay.command_id))).toHaveLength(1); expect((await outbox(config.command_id)).status).toBe('published');
    expect((await pool.query('select id from public.device_commands where config_version_id=$1',[config.id])).rowCount).toBe(1);
    const response=await fetch(`${base}/device-commands/${relay.command_id}`,{headers:{Authorization:`Bearer ${token}`}});
    expect(response.status).toBe(200); expect((await response.json()).status).toBe('timed_out');
  },40000);
  it('j: actual broker outage fails attempt 1, reconnect delivers attempt 2 after 10 seconds', async () => {
    const f=await fixture(); const command=await create(f);
    docker('stop','mosquitto');
    try {
      start(); await until(async()=> (await attempts(command.command_id))[0]?.result==='publish_failed');
      docker('start','mosquitto');
      for(let i=0;;i++) { try {await observer();break;} catch {if(i>15) throw new Error('Broker did not recover');await delay(150);} }
      await until(async()=> (await state(command.command_id)).status==='sent',14000);
      await until(()=>messages.some(m=>m.command_id===command.command_id));
      const rows=await attempts(command.command_id); expect(rows.map(a=>a.result)).toEqual(['publish_failed','published']);
      expect(rows[1].sent_at.getTime()-rows[0].sent_at.getTime()).toBeGreaterThanOrEqual(10000);
    } finally { docker('start','mosquitto'); }
  },30000);
  it('k,l,n: 3 real connection failures fail config and relay without refund or extra attempts', async () => {
    const f=await fixture(); const relay=await create(f); const config=await create(await fixture('SIM-02'),'config');
    docker('stop','mosquitto');
    try {
      start(); await until(async()=> (await state(relay.command_id)).status==='failed' && (await state(config.command_id)).status==='failed',26000);
      for(const id of [relay.command_id,config.command_id]) {
        expect((await state(id)).failure_reason).toBe('publish_failed');
        const rows=await attempts(id); expect(rows.map(a=>a.attempt_no)).toEqual([1,2,3]);
        expect(rows.every(a=>a.result==='publish_failed')).toBe(true);
        expect(rows[2].sent_at.getTime()-rows[0].sent_at.getTime()).toBeGreaterThanOrEqual(20000);
      }
      expect((await pool.query('select status,failure_reason from public.temperature_config_versions where id=$1',[config.id])).rows[0]).toEqual({status:'failed',failure_reason:'publish_failed'});
      expect((await pool.query('select manual_off_issued_seconds n from public.trips where id=$1',[f.trip])).rows[0].n).toBe(600);
      await stopWorkers(); start(); await delay(1100); expect(await attempts(relay.command_id)).toHaveLength(3);
    } finally {docker('start','mosquitto');}
  },35000);
  it('m: two independent worker processes publish once with one durable attempt', async () => {
    for(let i=0;;i++) {try{await observer();break;}catch{if(i>15)throw new Error('Broker did not recover');await delay(150);}}
    const command=await create(await fixture()); start(); start();
    await until(async()=> (await state(command.command_id)).status==='sent'); await delay(1300);
    expect(messages.filter(m=>m.command_id===command.command_id)).toHaveLength(1); expect(await attempts(command.command_id)).toHaveLength(1);
  });
  it('other topics remain pending; sent survives restart until its deadline', async () => {
    const id=(await pool.query("insert into public.outbox_events(topic,payload) values('be27.unrelated','{}') returning id")).rows[0].id;
    const command=await create(await fixture()); start(); await until(async()=> (await state(command.command_id)).status==='sent');
    await stopWorkers(); start(); await delay(1200);
    expect((await state(command.command_id)).status).toBe('sent'); expect(await attempts(command.command_id)).toHaveLength(1);
    expect((await pool.query('select status,attempts from public.outbox_events where id=$1',[id])).rows[0]).toEqual({status:'pending',attempts:0});
  });
  it('crash after 3 durable reservations cannot cause a fourth publish', async () => {
    await observer(); const command=await create(await fixture()); const row=await state(command.command_id);
    await pool.query(`insert into public.device_command_attempts(command_id,attempt_no,sent_at) select $1,n,now() from generate_series(1,3) n`,[row.id]);
    start(); await until(async()=> (await state(command.command_id)).status==='failed');
    expect(await attempts(command.command_id)).toHaveLength(3); expect(messages.some(m=>m.command_id===command.command_id)).toBe(false);
  });
  it('q: log identifiers and attempt numbers, never credentials or complete payloads', async () => {
    const text=logs.join(''); expect(text).toContain('"command_id":'); expect(text).toContain('"device_id":'); expect(text).toContain('"attempt_no":');
    expect(text).not.toContain(svc.SERVICE_PASSWORD); expect(text).not.toContain(token); expect(text).not.toContain('target_min'); expect(text).not.toContain('duration_seconds');
    expect(admin).toBeTruthy(); expect(hashes()).toEqual(beforeHashes);
  });
  it('TLS transport rejects credentials for another service', async () => {
    expect(()=>publisherTransport({...workerEnv,SERVICE_USER:'svc-ingest'})).toThrow('svc-publisher');
    // Real broker ACL remains enforced independently of the worker validation.
    const ingest=parse(readFileSync('secrets/services/svc-ingest.env'));
    const client=await connectAsync(workerEnv.MQTT_URL,{ca,username:ingest.SERVICE_USER,password:ingest.SERVICE_PASSWORD,protocolVersion:5,reconnectPeriod:0});
    clients.push(client);client.on('error',()=>undefined);
    await expect(client.publishAsync('devices/SIM-01/commands','be27-denied',{qos:1,retain:false})).rejects.toMatchObject({code:0x87});
  });
  it('a manual tick uses the same SQL locking and real TLS transport', async () => {
    const command=await create(await fixture());
    const worker=new Publisher(pool,publisherTransport(workerEnv),record=>logs.push(JSON.stringify(record)));
    await worker.tick(); expect((await state(command.command_id)).status).toBe('sent');
  });
});
