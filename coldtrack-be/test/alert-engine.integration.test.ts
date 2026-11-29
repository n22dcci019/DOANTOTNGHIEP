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
import { AlertsModule } from '../apps/api/src/alerts/alerts.module.js';

@Module({ imports:[ConfigModule.forRoot({isGlobal:true,envFilePath:resolve('../.env')}),ApiModule,AlertsModule] })
class EngineTestModule {}
jest.setTimeout(180000);
type Fixture={id:string;device:string;boot:string;base:string;seq:number};
type SampleOptions={temp?:number|null;door?:boolean|null;status?:Record<string,unknown>|null;quality?:string;backfill?:boolean;timed?:boolean};
type Worker={child:ChildProcess;records:Array<Record<string,unknown>>;times:number[]};
const range=(end:number,step=15)=>{const values:number[]=[];for(let n=0;n<end;n+=step)values.push(n);values.push(end);return values;};
describe('alert engine 3.4 (real worker/PostgreSQL/Auth/Mosquitto TLS)',()=>{
  const env={...parse(readFileSync('../.env')),...process.env};const svc=parse(readFileSync('secrets/services/svc-publisher.env'));
  const pool=new pg.Pool({connectionString:env.DATABASE_URL,max:8});
  const originals=readdirSync('../supabase/migrations').filter(n=>n.endsWith('.sql')).sort().slice(0,15).map(name=>({name,hash:createHash('sha256').update(readFileSync(`../supabase/migrations/${name}`)).digest('hex')}));
  const fixtures:Fixture[]=[];const workers:Worker[]=[];const commands:Buffer[]=[];
  let owner:string;let admin:string;let token:string;let drivers:string[];let fixtureNo=0;let peer:MqttClient;let app:INestApplication;let base:string;
  const logger={log:()=>undefined,debug:()=>undefined,verbose:()=>undefined,warn:()=>undefined,error:()=>undefined};
  const query=(text:string,params:unknown[]=[])=>pool.query(text,params);
  async function until(check:()=>boolean|Promise<boolean>,timeout=25000){const end=Date.now()+timeout;while(Date.now()<end){if(await check())return;await delay(30);}throw new Error('Real worker observation timed out');}
  function start():Worker{
    const child=spawn(process.execPath,[resolve('.test-dist/apps/worker/src/main.js')],{env:{...env,...svc,MQTT_URL:'mqtts://127.0.0.1:8883',MQTT_CA_FILE:resolve('infra/mosquitto/certs/ca.crt')},stdio:['ignore','pipe','pipe']});
    const worker:Worker={child,records:[],times:[]};let tail='';
    child.stdout!.on('data',b=>{tail+=String(b);const lines=tail.split('\n');tail=lines.pop()!;for(const line of lines){try{const record=JSON.parse(line);worker.records.push(record);if(record.event==='alert_engine_tick')worker.times.push(Date.parse(record.started_at));}catch{/* no raw payload in failures */}}});
    workers.push(worker);return worker;
  }
  async function stop(worker:Worker){if(worker.child.exitCode===null&&worker.child.signalCode===null)await new Promise<void>(r=>{worker.child.once('exit',()=>r());worker.child.kill();});}
  async function scan(count=1,failed=false){
    const current=Array.from({length:count},()=>start());
    try{await Promise.all(current.map(w=>until(()=>w.records.some(r=>r.event==='alert_engine_tick_failed'||r.event==='alert_engine_tick')||w.child.exitCode!==null||w.child.signalCode!==null)));
      for(const w of current)expect(w.records.filter(r=>r.event==='alert_engine_tick_failed')).toHaveLength(failed?1:0);
      for(const w of current)expect(w.records.some(r=>r.event===(failed?'alert_engine_tick_failed':'alert_engine_tick'))).toBe(true);
    }finally{await Promise.all(current.map(stop));}
  }
  async function fixture(options:{simulated?:boolean;config?:boolean;age?:number}={}):Promise<Fixture>{
    const id=randomUUID(),device=randomUUID(),vehicle=randomUUID(),shipment=randomUUID(),boot=randomUUID();
    const date=new Date(Date.now()-(options.age??1000)*1000).toISOString();const stamp=date.replace('Z','456Z');
    await query('insert into public.vehicles(id,plate) values($1,$2)',[vehicle,`AE34-${vehicle}`]);
    await query('insert into public.devices(id,device_code,vehicle_id,is_simulated) values($1,$2,$3,$4)',[device,`AE34-${device}`,vehicle,options.simulated??false]);
    await query("insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,'ae34',-20,-18,'in_transit')",[shipment,owner]);
    await query("insert into public.trips(id,shipment_id,vehicle_id,device_id,driver_id,status,departed_at) values($1,$2,$3,$4,$5,'in_transit',$6::timestamptz-interval '1 second')",[id,shipment,vehicle,device,drivers[fixtureNo++%drivers.length],stamp]);
    if(options.config!==false)await query("insert into public.temperature_config_versions(device_id,trip_id,config_version_no,target_min,target_max,status,issued_at,issued_by) values($1,$2,1,-20,-18,'approved',$3,$4)",[device,id,stamp,admin]);
    const f={id,device,boot,base:stamp,seq:0};fixtures.push(f);return f;
  }
  async function samples(f:Fixture,offsets:number[],options:SampleOptions={}){
    const rows=offsets.map(offset_seconds=>({message_id:randomUUID(),sequence_no:++f.seq,offset_seconds,
      temperature_c:options.temp===undefined?-17:options.temp,door_open:options.door??false,
      sensor_status:options.status===undefined?{temp:'ok',door:'ok',humidity:'ok',gps:'ok'}:options.status,
      time_quality:options.quality??'good',is_backfill:options.backfill??false,has_time:options.timed??true}));
    await query(`insert into public.telemetry_readings(message_id,device_id,trip_id,boot_id,sequence_no,monotonic_ms,measured_at_device,time_source,time_quality,received_at,is_backfill,temperature_c,out_of_range,door_open,sensor_status,config_version_no)
      select x.message_id,$2,$3,$4,x.sequence_no,x.sequence_no*15000,
        case when x.has_time then $5::timestamptz+x.offset_seconds*interval '1 second' end,
        case when x.has_time then 'gps' else 'unknown' end,x.time_quality,clock_timestamp(),x.is_backfill,x.temperature_c,
        coalesce(x.temperature_c < -30 or x.temperature_c > 10,false),x.door_open,x.sensor_status,1
      from jsonb_to_recordset($1::jsonb) x(message_id uuid,sequence_no bigint,offset_seconds double precision,temperature_c numeric,door_open boolean,sensor_status jsonb,time_quality text,is_backfill boolean,has_time boolean)`,[JSON.stringify(rows),f.device,f.id,f.boot,f.base]);
  }
  const alerts=async(f:Fixture,type='temp_high')=>(await query('select * from public.alerts where trip_id=$1 and type=$2 order by opened_at,id',[f.id,type])).rows;
  const state=async(f:Fixture,rule='temp_high')=>(await query('select * from public.alert_engine_state where trip_id=$1 and rule=$2',[f.id,rule])).rows[0];
  const events=async(id:string,type:string)=>(await query('select * from public.alert_events where alert_id=$1 and event_type=$2',[id,type])).rows;
  async function finish(f:Fixture){await query("update public.trips set status='completed',completed_at=clock_timestamp() where id=$1",[f.id]);}
  async function transition(id:string,action:'acknowledge'|'resolve'){
    const version=(await query('select version from public.alerts where id=$1',[id])).rows[0].version;
    const response=await fetch(`${base}/alerts/${id}/${action}`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({version,...(action==='resolve'?{resolution_note:'Engine integration reviewed'}:{})})});
    expect(response.status).toBe(200);return await response.json();
  }
  beforeAll(async()=>{
    const status=JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),'status','--workdir','..','--output','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
    const auth=createClient(status.API_URL,status.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const login=createClient(status.API_URL,status.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const email=`ae34-${randomUUID()}@example.test`,password=`Test-${randomUUID()}!`;
    const created=await auth.auth.admin.createUser({email,password,email_confirm:true});if(created.error||!created.data.user)throw new Error('Real Auth creation failed');admin=created.data.user.id;
    await query('insert into public.profiles(id,full_name,email) values($1,$2,$3)',[admin,'Engine integration',email]);
    await query("insert into public.account_access(user_id,role_id,status) select $1,id,'active' from public.roles where code='admin'",[admin]);
    const signed=await login.auth.signInWithPassword({email,password});if(signed.error||!signed.data.session)throw new Error('Real Auth login failed');token=signed.data.session.access_token;
    owner=(await query("select a.user_id from public.account_access a join public.roles r on r.id=a.role_id where r.code='customer' and a.status='active' limit 1")).rows[0].user_id;
    drivers=(await query("select a.user_id from public.account_access a join public.roles r on r.id=a.role_id where r.code='driver' and a.status='active' order by a.user_id")).rows.map(r=>r.user_id);
    const device=parse(readFileSync('secrets/devices/SIM-01.env'));
    peer=await connectAsync('mqtts://127.0.0.1:8883',{ca:readFileSync('infra/mosquitto/certs/ca.crt'),rejectUnauthorized:true,username:'SIM-01',password:device.DEVICE_PASSWORD,reconnectPeriod:0,protocolVersion:5});
    peer.on('message',(_,bytes)=>commands.push(bytes));await peer.subscribeAsync('devices/SIM-01/commands',{qos:1});
    Logger.overrideLogger(logger);app=await NestFactory.create(EngineTestModule,{logger});configureApi(app);await app.listen(0,'127.0.0.1');base=`${await app.getUrl()}/api/v1`;
  },60000);
  afterEach(async()=>{await Promise.all(workers.map(stop));await query("update public.trips set status='completed',completed_at=clock_timestamp() where id=any($1::uuid[]) and status='in_transit'",[fixtures.map(f=>f.id)]);});
  afterAll(async()=>{await Promise.all(workers.map(stop));await peer?.endAsync();await app?.close();Logger.overrideLogger(new Logger());expect(commands).toHaveLength(0);await pool.end();});
  it('a: 16 migrations, engine state unique/RLS, no client grants or policies',async()=>{
    expect((await query('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n).toBe(16);
    expect((await query("select relrowsecurity from pg_class where oid='public.alert_engine_state'::regclass")).rows[0].relrowsecurity).toBe(true);
    expect((await query("select 1 from pg_constraint where conname='alert_engine_state_trip_device_rule_key' and contype='u'")).rowCount).toBe(1);
    expect((await query("select 1 from pg_policies where schemaname='public' and tablename='alert_engine_state'")).rowCount).toBe(0);
    for(const role of ['anon','authenticated'])expect((await query("select has_table_privilege($1,'public.alert_engine_state','SELECT,INSERT,UPDATE,DELETE') allowed",[role])).rows[0].allowed).toBe(false);
  });
  it('b: high 121s opens exactly once at first sample, preserving microseconds',async()=>{
    const f=await fixture();await samples(f,range(120).concat(121));await scan();const a=await alerts(f);expect(a).toHaveLength(1);expect(a[0]).toMatchObject({status:'open',version:1});
    expect((await query('select opened_at=$2::timestamptz same from public.alerts where id=$1',[a[0].id,f.base])).rows[0].same).toBe(true);expect(await events(a[0].id,'opened')).toHaveLength(1);
    await scan();expect(await events(a[0].id,'recurred')).toHaveLength(0);
  });
  it('c: 119s high then normal never opens',async()=>{const f=await fixture();await samples(f,range(119));await samples(f,[120],{temp:-19});await scan();expect(await alerts(f)).toHaveLength(0);});
  it('d: real-device 45s gap resets a high run',async()=>{const f=await fixture();await samples(f,range(90).concat(range(105).map(n=>n+135)));await scan();expect(await alerts(f)).toHaveLength(0);await samples(f,[255]);await scan();expect(await alerts(f)).toHaveLength(1);expect((await state(f)).status).toBe('open');});
  it('e: gap over 300s cannot bridge a violation',async()=>{const f=await fixture();await samples(f,range(105).concat(range(105).map(n=>n+500)));await scan();expect(await alerts(f)).toHaveLength(0);await samples(f,[620]);await scan();expect(await alerts(f)).toHaveLength(1);});
  it('f: simulated 60s gap continues, 61s gap resets',async()=>{
    const kept=await fixture({simulated:true});await samples(kept,[0,60,120]);const reset=await fixture({simulated:true});await samples(reset,[0,61,121]);await scan();expect(await alerts(kept)).toHaveLength(1);expect(await alerts(reset)).toHaveLength(0);await samples(reset,[181]);await scan();expect(await alerts(reset)).toHaveLength(1);
  });
  it('g: low temperature for 120s opens temp_low',async()=>{const f=await fixture();await samples(f,range(120),{temp:-21});await scan();expect(await alerts(f,'temp_low')).toHaveLength(1);expect(await alerts(f)).toHaveLength(0);});
  it('h: door 120s opens; door 119s does not',async()=>{const yes=await fixture();await samples(yes,range(120),{door:true,temp:-19});const no=await fixture();await samples(no,range(119),{door:true,temp:-19});await samples(no,[120],{door:false,temp:-19});await scan();expect(await alerts(yes,'door_open')).toHaveLength(1);expect(await alerts(no,'door_open')).toHaveLength(0);});
  it('i: 120s in inner band recovers temperature without resolving',async()=>{const f=await fixture();await samples(f,range(120));await scan();await samples(f,range(120).map(n=>n+135),{temp:-19});await scan();const a=(await alerts(f))[0];expect(a.recovered_at).toBeInstanceOf(Date);expect(a.status).toBe('open');expect(await events(a.id,'recovered')).toHaveLength(1);});
  it('j: target_max itself is not inside the recovery band',async()=>{const f=await fixture();await samples(f,range(120));await scan();await samples(f,range(135).map(n=>n+135),{temp:-18});await scan();expect((await alerts(f))[0].recovered_at).toBeNull();});
  it('k: unknown time resets thermal run and cannot refresh connectivity',async()=>{
    const f=await fixture();await samples(f,range(90));await samples(f,[105],{quality:'unknown'});await scan();expect(await alerts(f)).toHaveLength(0);expect((await state(f)).started_at).toBeNull();
    expect((await query("select last_fresh_at=$2::timestamptz+interval '90 seconds' same from public.alert_engine_state where trip_id=$1 and rule='connection_lost'",[f.id,f.base])).rows[0].same).toBe(true);
    await samples(f,range(105).map(n=>n+120));await scan();expect(await alerts(f)).toHaveLength(0);
  });
  it('l: live sample within 300s prevents connection_lost',async()=>{const f=await fixture({age:200});await samples(f,[0],{temp:-19});await scan();expect(await alerts(f,'connection_lost')).toHaveLength(0);});
  it('m: absence over 300s opens; first fresh live sample recovers',async()=>{const f=await fixture({age:600});await samples(f,[0],{temp:-19});await scan();expect(await alerts(f,'connection_lost')).toHaveLength(1);await samples(f,[(Date.now()-Date.parse(f.base))/1000],{temp:-19});await scan();const a=(await alerts(f,'connection_lost'))[0];expect(a.recovered_at).toBeInstanceOf(Date);expect(a.status).toBe('open');});
  it('n: backfill never opens realtime thermal alerts or refreshes connectivity',async()=>{const f=await fixture({age:200});await samples(f,range(120),{backfill:true});await scan();expect(await alerts(f)).toHaveLength(0);expect((await state(f)).last_fresh_at).toBeNull();});
  it('o: no configuration disables temperature only; door/lost still work',async()=>{const door=await fixture({config:false});await samples(door,range(120),{door:true});const lost=await fixture({config:false,age:600});await scan();expect(await alerts(door)).toHaveLength(0);expect(await alerts(door,'door_open')).toHaveLength(1);expect(await alerts(lost,'connection_lost')).toHaveLength(1);});
  it('p: resolved then violation again creates a new opened alert, never recurred',async()=>{const f=await fixture();await samples(f,range(120));await scan();const old=(await alerts(f))[0];await transition(old.id,'resolve');await samples(f,[135],{temp:-19});await samples(f,range(120).map(n=>n+150));await scan();const all=await alerts(f);expect(all).toHaveLength(2);const fresh=all.find(a=>a.id!==old.id)!;expect(fresh.status).toBe('open');expect(await events(fresh.id,'opened')).toHaveLength(1);expect(await events(fresh.id,'recurred')).toHaveLength(0);});
  it('p2: recovered unresolved alert recurs on the same row and clears recovery',async()=>{const f=await fixture();await samples(f,range(120));await scan();const id=(await alerts(f))[0].id;await samples(f,range(120).map(n=>n+135),{temp:-19});await scan();expect((await alerts(f))[0].recovered_at).not.toBeNull();await samples(f,range(120).map(n=>n+270));await scan();expect(await alerts(f)).toHaveLength(1);expect((await alerts(f))[0]).toMatchObject({id,recovered_at:null});expect(await events(id,'recurred')).toHaveLength(1);await scan();expect(await events(id,'recurred')).toHaveLength(1);});
  it('p3: temp error for 200s resets the thermal counter',async()=>{const f=await fixture();await samples(f,range(60));await samples(f,range(200).map(n=>n+75),{status:{temp:'lỗi',door:'ok'}});await scan();expect(await alerts(f)).toHaveLength(0);expect((await state(f)).started_at).toBeNull();});
  it.each([null,{}, {humidity:'ok'}])('p4: missing/unknown temp status %j resets thermal counter',async sensor=>{const f=await fixture();await samples(f,range(60));await samples(f,range(200).map(n=>n+75),{status:sensor});await scan();expect(await alerts(f)).toHaveLength(0);expect((await state(f)).started_at).toBeNull();});
  it('p5: temp OK and door error are independent',async()=>{const f=await fixture();await samples(f,range(120),{door:true,status:{temp:'OK',door:'lỗi'}});await scan();expect(await alerts(f)).toHaveLength(1);expect(await alerts(f,'door_open')).toHaveLength(0);});
  it('p6: sensor error with fresh live samples still proves connectivity',async()=>{const f=await fixture({age:200});await samples(f,range(200),{status:{temp:42,door:false}});await scan();expect(await alerts(f)).toHaveLength(0);expect(await alerts(f,'connection_lost')).toHaveLength(0);expect((await state(f,'connection_lost')).last_fresh_at).not.toBeNull();});
  it('p7: loss timeout is measured from the last live sample even when sensor was faulty',async()=>{const f=await fixture({age:301});await query("update public.trips set departed_at=$2::timestamptz+interval '10 seconds' where id=$1",[f.id,f.base]);await samples(f,[0],{status:{temp:'error'}});await scan();const a=(await alerts(f,'connection_lost'))[0];expect(a).toBeDefined();expect((await query("select opened_at=$2::timestamptz+interval '300 seconds' same from public.alerts where id=$1",[a.id,f.base])).rows[0].same).toBe(true);});
  it('q: completed/cancelled trips cannot produce engine alerts',async()=>{for(const status of ['completed','cancelled']){const f=await fixture();await samples(f,range(120),{door:true});await query('update public.trips set status=$2,completed_at=clock_timestamp() where id=$1',[f.id,status]);await scan();expect((await query('select 1 from public.alerts where trip_id=$1',[f.id])).rowCount).toBe(0);}});
  it('r: restart resumes pending counter and does not replay an opened alert',async()=>{const f=await fixture();await samples(f,range(60));await scan();expect((await state(f)).started_at).not.toBeNull();await samples(f,[75,90,105,120]);await scan();const a=(await alerts(f))[0];expect((await query('select opened_at=$2::timestamptz same from public.alerts where id=$1',[a.id,f.base])).rows[0].same).toBe(true);await scan();expect(await alerts(f)).toHaveLength(1);expect(await events(a.id,'opened')).toHaveLength(1);});
  it('s: two real worker processes, 20 concurrent runs without duplicate alerts/events',async()=>{for(let n=0;n<20;n++){const f=await fixture();await samples(f,range(121));await scan(2);const all=await alerts(f);expect(all).toHaveLength(1);expect(await events(all[0].id,'opened')).toHaveLength(1);await finish(f);}console.log('s: 20/20 two-worker concurrency runs passed');});
  it('t: every engine open/recovery has matching event/audit with actor null',async()=>{const f=await fixture();await samples(f,range(120));await scan();await samples(f,range(120).map(n=>n+135),{temp:-19});await scan();const a=(await alerts(f))[0];for(const type of ['opened','recovered']){const event=await events(a.id,type);expect(event).toHaveLength(1);expect(event[0].actor_id).toBeNull();const audit=(await query('select * from public.audit_logs where entity_id=$1 and action=$2',[a.id,`alerts.${type}`])).rows;expect(audit).toHaveLength(1);expect(audit[0].actor_id).toBeNull();}});
  it('u: real API 2.8 can acknowledge/resolve an engine-created alert',async()=>{const f=await fixture();await samples(f,range(120));await scan();const a=(await alerts(f))[0];expect((await transition(a.id,'acknowledge')).status).toBe('acknowledged');expect((await transition(a.id,'resolve')).status).toBe('resolved');});
  it('v: one device cannot advance another device rule state',async()=>{const hot=await fixture();const other=await fixture();await samples(hot,range(120));await samples(other,range(120),{temp:-19});await scan();expect(await alerts(hot)).toHaveLength(1);expect(await alerts(other)).toHaveLength(0);expect((await state(other)).started_at).toBeNull();});
  it('w: migrations 1-15 checksums unchanged; only migration 16 is new',()=>{expect(originals).toHaveLength(15);for(const f of originals)expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${f.name}`)).digest('hex')).toBe(f.hash);expect(readdirSync('../supabase/migrations').filter(n=>n.endsWith('.sql'))).toHaveLength(16);});
  it('worker scans again after its real 15-second interval',async()=>{const worker=start();try{await until(()=>worker.times.length>=2,23000);expect(worker.times[1]-worker.times[0]).toBeGreaterThanOrEqual(14500);}finally{await stop(worker);}});
  it('119.999999s cannot satisfy a 120s violation',async()=>{const f=await fixture();await samples(f,range(105).concat(119.999999));await scan();expect(await alerts(f)).toHaveLength(0);await samples(f,[120]);await scan();expect(await alerts(f)).toHaveLength(1);});
  it('a new qualified violation after interrupted recovery recurs without a second row',async()=>{const f=await fixture();await samples(f,range(120));await scan();const id=(await alerts(f))[0].id;await samples(f,range(60).map(n=>n+135),{temp:-19});await scan();expect((await alerts(f))[0].recovered_at).toBeNull();await samples(f,range(120).map(n=>n+210));await scan();expect(await alerts(f)).toHaveLength(1);expect(await events(id,'recurred')).toHaveLength(1);});
  it('door recovery requires 120 continuous valid closed seconds',async()=>{const f=await fixture();await samples(f,range(120),{door:true,temp:-19});await scan();await samples(f,range(119).map(n=>n+135),{door:false,temp:-19});await scan();expect((await alerts(f,'door_open'))[0].recovered_at).toBeNull();await samples(f,[255],{door:false,temp:-19});await scan();expect((await alerts(f,'door_open'))[0].recovered_at).not.toBeNull();});
  it('event insertion failure rolls back alert, audit and persistent cursor',async()=>{const f=await fixture();await samples(f,range(120));await query("alter table public.alert_events add constraint ae34_atomic_failure check(event_type <> 'opened') not valid");try{await scan(1,true);expect(await alerts(f)).toHaveLength(0);expect((await query('select 1 from public.alert_engine_state where trip_id=$1',[f.id])).rowCount).toBe(0);}finally{await query('alter table public.alert_events drop constraint ae34_atomic_failure');}await scan();expect(await alerts(f)).toHaveLength(1);});
});
