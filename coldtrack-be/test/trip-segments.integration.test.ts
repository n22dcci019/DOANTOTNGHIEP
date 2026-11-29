import 'reflect-metadata';
import { beforeAll, afterAll, describe, it, expect, jest } from '@jest/globals';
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
import { TripsModule } from '../apps/api/src/trips/trips.module.js';
import { TemperatureConfigsModule } from '../apps/api/src/temperature-configs/temperature-configs.module.js';

@Module({imports:[ConfigModule.forRoot({isGlobal:true,envFilePath:resolve('../.env')}),ApiModule,TripsModule,TemperatureConfigsModule]})
class SegmentsTestModule {}
jest.setTimeout(60000);
type Trip = {id:string;version:number;device_id:string;shipment_id:string;status:string;departed_at:string;completed_at:string};
type Fixture = {id:string;code:string};
describe('trip segments 3.3: real PostgreSQL, Auth and Mosquitto TLS',()=>{
  const env={...parse(readFileSync('../.env')),...process.env};
  const svc=parse(readFileSync('secrets/services/svc-ingest.env'));
  const pool=new pg.Pool({connectionString:env.DATABASE_URL,max:8});
  const devices:Record<string,{id:string;vehicle_id:string}>={};
  const accounts:Record<string,{id:string;token:string}>={};
  const peers:Record<string,MqttClient>={};const acks=new Set<string>();
  const logs:Array<Record<string,unknown>>=[];
  const hashes=readdirSync('../supabase/migrations').sort().map(name=>({name,hash:createHash('sha256').update(readFileSync(`../supabase/migrations/${name}`)).digest('hex')}));
  let app:INestApplication;let base:string;let child:ChildProcess;let tail='';let boot:string=randomUUID();let conn:string=randomUUID();let session=1;let seq=0;
  let first:Fixture;let firstStart:string;let firstEnd:string;let switched:Fixture;let oldBoot:string;let switchedStart:string;let switchedEnd:string;
  const logger={log:()=>undefined,debug:()=>undefined,verbose:()=>undefined,warn:()=>undefined,error:()=>undefined};
  async function until(check:()=>boolean|Promise<boolean>){for(let n=0;n<400;n++){if(await check())return;await delay(25);}throw new Error('Real ingest observation timed out');}
  const sql=async(query:string,args:unknown[]=[])=>pool.query(query,args);
  const segments=async(f:Fixture)=>(await sql('select * from public.device_sessions where trip_id=$1 order by started_at',[f.id])).rows;
  const stored=async(id:string)=>(await sql('select * from public.telemetry_readings where message_id=$1',[id])).rows[0];
  const state=async()=>(await sql('select * from public.device_latest_state where device_id=$1',[devices['SIM-01'].id])).rows[0];
  const sample=(at=new Date().toISOString(),b=boot,code='SIM-01')=>({schema_version:1,device_code:code,message_id:randomUUID(),boot_id:b,sequence_no:++seq,monotonic_ms:seq*15000,
    measured_at_device:at,time_source:'gps',time_quality:'good',is_backfill:false,temperature_c:-20,humidity_pct:60,door_open:false,
    gps:{fix:true,lat:10,lng:106},relay_state:'on',control_mode:'auto',manual_expires_at:null,config_version_no:1,sensor_status:{temp:'ok'}});
  async function reading(data=sample()){await peers[data.device_code].publishAsync(`devices/${data.device_code}/telemetry`,JSON.stringify(data),{qos:1});await until(()=>acks.has(data.message_id));return await stored(data.message_id);}
  async function online(){const n=logs.length;await peers['SIM-01'].publishAsync('devices/SIM-01/status',JSON.stringify({schema_version:1,device_code:'SIM-01',boot_id:boot,connection_boot_id:boot,connection_id:conn,session_seq:session,state:'online'}),{qos:1});await until(()=>logs.slice(n).some(r=>r.kind==='status'));}
  const driver=(code:string)=>accounts[code==='SIM-02'?'driver2':'driver'];
  async function fixture(code='SIM-01'):Promise<Fixture>{
    const shipment=randomUUID();const id=randomUUID();
    await sql("insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,'be33',-20,-18,'scheduled')",[shipment,accounts.customer.id]);
    await sql("insert into public.trips(id,shipment_id,vehicle_id,device_id,driver_id,status) values($1,$2,$3,$4,$5,'scheduled')",[id,shipment,devices[code].vehicle_id,devices[code].id,driver(code).id]);
    return{id,code};
  }
  const trip=async(f:Fixture)=>(await sql('select * from public.trips where id=$1',[f.id])).rows[0] as Trip;
  async function request(f:Fixture,action:string,version:number){return fetch(`${base}/trips/${f.id}/${action}`,{method:'POST',headers:{Authorization:`Bearer ${driver(f.code).token}`,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({version})});}
  async function depart(f:Fixture){const response=await request(f,'depart',(await trip(f)).version);expect(response.status).toBe(200);return await response.json() as Trip;}
  async function proof(f:Fixture){await sql("insert into public.delivery_proofs(trip_id,photo_path,signed_by,received_at,created_by) values($1,$2,'Receiver',now(),$3) on conflict(trip_id) do nothing",[f.id,`proofs/${f.id}/fixture.jpg`,driver(f.code).id]);}
  async function complete(f:Fixture){await proof(f);const response=await request(f,'complete',(await trip(f)).version);expect(response.status).toBe(200);return await response.json() as Trip;}
  async function boundary(f:Fixture,column:'started_at'|'ended_at'){
    return(await sql(`select to_char(${column} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') at from public.device_sessions where trip_id=$1 order by started_at limit 1`,[f.id])).rows[0].at as string;
  }
  beforeAll(async()=>{
    const status=JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),'status','--workdir','..','--output','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
    const auth=createClient(status.API_URL,status.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const login=createClient(status.API_URL,status.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    for(const [name,role] of [['customer','customer'],['driver','driver'],['driver2','driver'],['admin','admin']]){
      const email=`be33-${randomUUID()}@example.test`;const password=`Test-${randomUUID()}!`;
      const user=await auth.auth.admin.createUser({email,password,email_confirm:true});if(user.error||!user.data.user)throw new Error('Auth creation failed');const id=user.data.user.id;
      await sql('insert into public.profiles(id,full_name,email) values($1,$2,$3)',[id,name,email]);
      await sql("insert into public.account_access(user_id,role_id,status) select $1,id,'active' from public.roles where code=$2",[id,role]);
      const result=await login.auth.signInWithPassword({email,password});if(result.error||!result.data.session)throw new Error('Auth login failed');accounts[name]={id,token:result.data.session.access_token};
    }
    for(const code of ['SIM-01','SIM-02']){
      devices[code]=(await sql('select id,vehicle_id from public.devices where device_code=$1',[code])).rows[0];
      const secret=parse(readFileSync(`secrets/devices/${code}.env`));peers[code]=await connectAsync('mqtts://127.0.0.1:8883',{ca:readFileSync('infra/mosquitto/certs/ca.crt'),rejectUnauthorized:true,username:code,password:secret.DEVICE_PASSWORD,protocolVersion:5,reconnectPeriod:0});
      peers[code].on('message',(_,bytes)=>acks.add(JSON.parse(bytes.toString()).message_id));await peers[code].subscribeAsync(`devices/${code}/sync-acks`,{qos:1});await peers[code].publishAsync(`devices/${code}/status`,'',{qos:1,retain:true});
    }
    Logger.overrideLogger(logger);app=await NestFactory.create(SegmentsTestModule,{logger});configureApi(app);await app.listen(0,'127.0.0.1');base=`${await app.getUrl()}/api/v1`;
    child=spawn(process.execPath,[resolve('.test-dist/apps/ingest/src/main.js')],{env:{...env,...svc,MQTT_URL:'mqtts://127.0.0.1:8883',MQTT_CA_FILE:resolve('infra/mosquitto/certs/ca.crt')},stdio:['ignore','pipe','pipe']});
    child.stdout!.on('data',bytes=>{tail+=String(bytes);const lines=tail.split('\n');tail=lines.pop()!;for(const line of lines){try{logs.push(JSON.parse(line));}catch{/* no payload output */}}});
    await until(()=>logs.some(r=>r.event==='ingest_ready'));
  },60000);
  afterAll(async()=>{if(child&&child.exitCode===null)await new Promise<void>(r=>{child.once('exit',()=>r());child.kill();});await Promise.all(Object.values(peers).map(p=>p.endAsync()));await app?.close();Logger.overrideLogger(new Logger());await pool.end();});
  it('a: exactly 15 migrations; no new migration',async()=>{expect(hashes).toHaveLength(15);expect((await sql('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n).toBe(15);});
  it('b: depart creates one segment for active boot with exact departed_at and start monotonic',async()=>{
    await online();const latest=await reading();expect((await sql('select 1 from public.device_sessions where device_id=$1',[devices['SIM-01'].id])).rowCount).toBe(0);
    first=await fixture();await depart(first);firstStart=await boundary(first,'started_at');
    expect(await segments(first)).toHaveLength(1);expect((await segments(first))[0]).toMatchObject({device_id:devices['SIM-01'].id,boot_id:boot,trip_id:first.id,ended_at:null,start_monotonic_ms:latest.monotonic_ms});
    expect((await sql('select s.started_at=t.departed_at same from public.device_sessions s join public.trips t on t.id=s.trip_id where t.id=$1',[first.id])).rows[0].same).toBe(true);
  });
  it('c: no active boot rejects depart with 422 and no segment',async()=>{
    const f=await fixture('SIM-02');await sql('insert into public.device_latest_state(device_id,last_fresh_sample_at,updated_at) values($1,clock_timestamp(),now())',[devices['SIM-02'].id]);
    expect((await request(f,'depart',1)).status).toBe(422);expect(await segments(f)).toHaveLength(0);expect((await trip(f)).status).toBe('scheduled');
    await sql("update public.trips set status='cancelled' where id=$1",[f.id]);
  });
  it('d: live at inclusive start assigns; before start does not',async()=>{
    expect((await reading(sample(firstStart))).trip_id).toBe(first.id);
    expect((await reading(sample(new Date(Date.parse(firstStart)-1000).toISOString()))).trip_id).toBeNull();
  });
  it('e: complete closes exact boundary and excludes at/after completed_at',async()=>{
    const last=await reading();await complete(first);firstEnd=await boundary(first,'ended_at');
    expect((await segments(first))[0].end_monotonic_ms).toBe(last.monotonic_ms);
    expect((await sql('select s.ended_at=t.completed_at same from public.device_sessions s join public.trips t on t.id=s.trip_id where t.id=$1',[first.id])).rows[0].same).toBe(true);
    expect((await reading(sample(firstEnd))).trip_id).toBeNull();expect((await reading(sample(new Date(Date.parse(firstEnd)+1000).toISOString()))).trip_id).toBeNull();
  });
  it('f: backfill uses closed historical segment even while another trip is current',async()=>{
    await reading();const current=await fixture();await depart(current);
    expect((await reading({...sample(firstStart),is_backfill:true})).trip_id).toBe(first.id);
    expect((await reading({...sample(new Date(Date.parse(firstStart)-1000).toISOString()),is_backfill:true})).trip_id).toBeNull();await complete(current);
  });
  it('g: backfill never creates/closes segments',async()=>{const before=(await sql('select * from public.device_sessions order by id')).rows;await reading({...sample(firstStart,randomUUID()),is_backfill:true});expect((await sql('select * from public.device_sessions order by id')).rows).toEqual(before);});
  it('h: null measured time stays unassigned; exact replay preserves an existing assignment',async()=>{
    const unknown={...sample(),time_source:'unknown',time_quality:'unknown',measured_at_device:null} as unknown as ReturnType<typeof sample>;expect((await reading(unknown)).trip_id).toBeNull();
    const data={...sample(firstStart),is_backfill:true};const firstRow=await reading(data);expect(firstRow.trip_id).toBe(first.id);acks.delete(data.message_id);expect((await reading(data)).trip_id).toBe(first.id);
  });
  it('i: one boot spans two separate trip segments',async()=>{
    await reading();const second=await fixture();await depart(second);const at=await boundary(second,'started_at');expect((await reading(sample(at))).trip_id).toBe(second.id);await complete(second);
    expect((await reading({...sample(firstStart),is_backfill:true})).trip_id).toBe(first.id);expect((await reading({...sample(at),is_backfill:true})).trip_id).toBe(second.id);
  });
  it('j: overlapping segments leave trip/session null and log ambiguity',async()=>{
    const extra=(await sql('insert into public.device_sessions(device_id,boot_id,trip_id,started_at,ended_at) select device_id,boot_id,trip_id,started_at,ended_at from public.device_sessions where trip_id=$1 returning id',[first.id])).rows[0].id;
    try{const data={...sample(firstStart),is_backfill:true};const row=await reading(data);expect(row.trip_id).toBeNull();expect(row.session_id).toBeNull();expect(logs.some(r=>r.event==='overlapping_trip_segments'&&r.message_id===data.message_id)).toBe(true);}finally{await sql('delete from public.device_sessions where id=$1',[extra]);}
  });
  it('k: replacing boot closes old segment atomically without creating a new one',async()=>{
    await reading();switched=await fixture();await depart(switched);switchedStart=await boundary(switched,'started_at');const oldLast=await reading();oldBoot=boot;
    boot=randomUUID();conn=randomUUID();session++;await online();const incoming=await reading();switchedEnd=await boundary(switched,'ended_at');
    expect((await segments(switched))[0]).toMatchObject({boot_id:oldBoot,end_monotonic_ms:oldLast.monotonic_ms});expect(await segments(switched)).toHaveLength(1);expect((await trip(switched)).status).toBe('in_transit');
    expect((await sql('select s.ended_at=r.received_at same from public.device_sessions s cross join public.telemetry_readings r where s.trip_id=$1 and r.message_id=$2',[switched.id,incoming.message_id])).rows[0].same).toBe(true);
    expect(incoming.trip_id).toBeNull();expect(logs.some(r=>r.event==='boot_changed_during_trip'&&r.trip_id===switched.id)).toBe(true);
  });
  it('l: new boot stays unassigned; late old boot assigns only within its closed segment',async()=>{
    expect((await reading()).trip_id).toBeNull();expect((await reading({...sample(switchedStart,oldBoot),is_backfill:true})).trip_id).toBe(switched.id);
    expect((await reading({...sample(switchedEnd,oldBoot),is_backfill:true})).trip_id).toBeNull();await complete(switched);expect(await boundary(switched,'ended_at')).toBe(switchedEnd);
  });
  it('m: two completes and a live MQTT sample concurrently, 20 runs',async()=>{
    for(let n=0;n<20;n++){
      await reading();const f=await fixture();await depart(f);await reading();await proof(f);const version=(await trip(f)).version;
      const future=sample(new Date(Date.now()+10000).toISOString());
      const results=await Promise.all([request(f,'complete',version),request(f,'complete',version),reading(future)]);
      expect([(results[0] as Response).status,(results[1] as Response).status].sort()).toEqual([200,422]);
      expect((await stored(future.message_id)).trip_id).toBeNull();expect((await segments(f))[0].ended_at).toBeInstanceOf(Date);
      const invalid=await sql(`select 1 from public.telemetry_readings r where r.trip_id=$1 and not exists
        (select 1 from public.device_sessions s where s.trip_id=r.trip_id and s.device_id=r.device_id and s.boot_id=r.boot_id
         and r.measured_at_device>=s.started_at and r.measured_at_device<s.ended_at)`,[f.id]);expect(invalid.rowCount).toBe(0);
    }
    console.log('m: 20/20 two-complete + live MQTT concurrency runs passed');
  });
  it('n: SIM-02 cannot use SIM-01 segments',async()=>{const row=await reading(sample(firstStart,oldBoot,'SIM-02'));expect(row.trip_id).toBeNull();expect(row.session_id).toBeNull();});
  it('config API and telemetry attribution finish without a trip/device FK deadlock',async()=>{
    await reading();const f=await fixture();await depart(f);
    const gate=await pool.connect();let pendingReading:ReturnType<typeof reading>|undefined;let pendingConfig:Promise<Response>|undefined;
    try{
      await gate.query('begin');await gate.query('select device_id from public.device_latest_state where device_id=$1 for update',[devices['SIM-01'].id]);
      pendingReading=reading();
      await until(async()=>Boolean((await sql("select 1 from pg_stat_activity where wait_event_type='Lock' and query like 'select * from public.device_latest_state%'")).rowCount));
      pendingConfig=fetch(`${base}/trips/${f.id}/temperature-configs`,{method:'POST',headers:{Authorization:`Bearer ${accounts.admin.token}`,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({version:(await trip(f)).version,target_min:-20,target_max:-18})});
      await until(async()=>Boolean((await sql(`select 1 from pg_stat_activity where wait_event_type='Lock' and query like '%"devices"%'`)).rowCount));
      await gate.query('commit');
      expect((await pendingReading).trip_id).toBe(f.id);expect((await pendingConfig).status).toBe(201);
    }finally{await gate.query('rollback');gate.release();await Promise.allSettled([pendingReading,pendingConfig].filter(Boolean));}
    await complete(f);
  });
  it('o: second active trip is rejected; no second open segment',async()=>{
    await reading();const current=await fixture();await depart(current);await expect(fixture()).rejects.toMatchObject({code:'23505'});
    expect((await sql('select id from public.device_sessions where device_id=$1 and ended_at is null',[devices['SIM-01'].id])).rowCount).toBe(1);await complete(current);
  });
  it('p: anon/authenticated cannot read internal segments',async()=>{for(const role of ['anon','authenticated']){const db=await pool.connect();try{await db.query('begin');await db.query(`set local role ${role}`);await expect(db.query('select * from public.device_sessions')).rejects.toMatchObject({code:'42501'});}finally{await db.query('rollback');db.release();}}});
  it('q: every assigned reading matches exactly one device/boot/trip/time segment',async()=>{
    expect((await sql(`select r.message_id from public.telemetry_readings r where r.trip_id is not null and
      (select count(*) from public.device_sessions s where s.device_id=r.device_id and s.boot_id=r.boot_id and s.trip_id=r.trip_id
       and r.measured_at_device>=s.started_at and (s.ended_at is null or r.measured_at_device<s.ended_at))<>1`)).rowCount).toBe(0);
  });
  it('r: historical attribution preserves latest sensors, sequence, freshness and connection',async()=>{
    const before=await state();await reading({...sample(firstStart,oldBoot),is_backfill:true});const after=await state();
    delete before.last_received_at;delete before.updated_at;delete after.last_received_at;delete after.updated_at;expect(after).toEqual(before);
  });
  it('s: all 15 migration checksums unchanged',()=>{for(const f of hashes)expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${f.name}`)).digest('hex')).toBe(f.hash);expect(readdirSync('../supabase/migrations').filter(f=>f.endsWith('.sql'))).toHaveLength(15);});
});
