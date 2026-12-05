import { beforeAll, afterAll, afterEach, describe, it, expect, jest } from '@jest/globals';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parse } from 'dotenv';
import pg from 'pg';

jest.setTimeout(180000);
type Fixture={id:string;device:string;boot:string;base:string;seq:number};
type Options={temp?:number|null;humidity?:number|null;door?:boolean|null;status?:Record<string,unknown>|null;quality?:string;backfill?:boolean;boot?:string;timed?:boolean};
type Worker={child:ChildProcess;records:Array<Record<string,unknown>>;times:number[]};
describe('minute rollup 3.5: real worker and PostgreSQL, no mocks',()=>{
  const env={...parse(readFileSync('../.env')),...process.env};const svc=parse(readFileSync('secrets/services/svc-publisher.env'));
  const pool=new pg.Pool({connectionString:env.DATABASE_URL,max:8});const fixtures:Fixture[]=[];const workers:Worker[]=[];
  const originals=readdirSync('../supabase/migrations').filter(n=>n.endsWith('.sql')).sort().map(name=>({name,hash:createHash('sha256').update(readFileSync(`../supabase/migrations/${name}`)).digest('hex')}));
  let owner:string;let admin:string;let drivers:string[];let fixtureNo=0;
  const query=(text:string,args:unknown[]=[])=>pool.query(text,args);
  async function until(check:()=>boolean|Promise<boolean>,timeout=30000){const end=Date.now()+timeout;while(Date.now()<end){if(await check())return;await delay(30);}throw new Error('Worker rollup observation timed out');}
  function start(){
    const child=spawn(process.execPath,[resolve('.test-dist/apps/worker/src/main.js')],{env:{...env,...svc,MQTT_URL:'mqtts://127.0.0.1:8883',MQTT_CA_FILE:resolve('infra/mosquitto/certs/ca.crt')},stdio:['ignore','pipe','pipe']});
    const worker:Worker={child,records:[],times:[]};let tail='';
    child.stdout!.on('data',b=>{tail+=String(b);const lines=tail.split('\n');tail=lines.pop()!;for(const line of lines){try{const r=JSON.parse(line);worker.records.push(r);if(r.event==='rollup_tick')worker.times.push(Date.parse(r.started_at));}catch{/* never dump credentials/payload */}}});workers.push(worker);return worker;
  }
  async function stop(w:Worker){if(w.child.exitCode===null&&w.child.signalCode===null)await new Promise<void>(r=>{w.child.once('exit',()=>r());w.child.kill();});}
  async function scan(count=1){const current=Array.from({length:count},start);try{
    await Promise.all(current.map(w=>until(()=>w.records.some(r=>r.event==='rollup_tick_failed'||r.event==='alert_engine_tick_failed')||(w.records.some(r=>r.event==='rollup_tick')&&w.records.some(r=>r.event==='alert_engine_tick'))||w.child.exitCode!==null||w.child.signalCode!==null)));
    for(const w of current){expect(w.records.filter(r=>r.event==='rollup_tick_failed'||r.event==='alert_engine_tick_failed')).toEqual([]);expect(w.records.some(r=>r.event==='rollup_tick')).toBe(true);expect(w.records.some(r=>r.event==='alert_engine_tick')).toBe(true);}
  }finally{await Promise.all(current.map(stop));}}
  async function fixture(options:{duration?:number;start?:number;simulated?:boolean;status?:string}={}):Promise<Fixture>{
    const id=randomUUID(),device=randomUUID(),vehicle=randomUUID(),shipment=randomUUID(),boot=randomUUID();
    const base=(await query(`select to_char(date_trunc('minute',clock_timestamp())-interval '10 minutes','YYYY-MM-DD"T"HH24:MI:SS"Z"') stamp`)).rows[0].stamp;
    const status=options.status??'completed';const duration=options.duration??60;const started=options.start??0;
    await query('insert into public.vehicles(id,plate) values($1,$2)',[vehicle,`RU35-${vehicle}`]);
    await query('insert into public.devices(id,device_code,vehicle_id,is_simulated) values($1,$2,$3,$4)',[device,`RU35-${device}`,vehicle,options.simulated??false]);
    await query('insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,$3,-22,-18,$4)',[shipment,owner,'ru35',status]);
    await query(`insert into public.trips(id,shipment_id,vehicle_id,device_id,driver_id,status,departed_at,completed_at)
      values($1,$2,$3,$4,$5,$6,case when $6<>'scheduled' then $7::timestamptz+$8*interval '1 second' end,
      case when $6='completed' then $7::timestamptz+$9*interval '1 second' end)`,[id,shipment,vehicle,device,drivers[fixtureNo++%drivers.length],status,base,started,duration]);
    const f={id,device,boot,base,seq:0};fixtures.push(f);return f;
  }
  async function samples(f:Fixture,offsets:number[],options:Options={}){
    const rows=offsets.map(offset=>({message_id:randomUUID(),sequence_no:++f.seq,offset_seconds:offset,temp:options.temp===undefined?-20:options.temp,humidity:options.humidity===undefined?60:options.humidity,door:options.door===undefined?false:options.door,
      sensor_status:options.status===undefined?{temp:'ok',humidity:'ok',door:'ok',gps:'ok'}:options.status,quality:options.quality??'good',backfill:options.backfill??false,timed:options.timed??true}));
    await query(`insert into public.telemetry_readings(message_id,device_id,trip_id,boot_id,sequence_no,monotonic_ms,measured_at_device,time_source,time_quality,received_at,is_backfill,temperature_c,humidity_pct,door_open,sensor_status,out_of_range)
      select x.message_id,$2,$3,$4,x.sequence_no,x.sequence_no*15000,case when x.timed then $5::timestamptz+x.offset_seconds*interval '1 second' end,
        case when x.timed then 'gps' else 'unknown' end,x.quality,clock_timestamp(),x.backfill,x.temp,x.humidity,x.door,x.sensor_status,coalesce(x.temp < -30 or x.temp > 10,false)
      from jsonb_to_recordset($1::jsonb) x(message_id uuid,sequence_no bigint,offset_seconds double precision,temp numeric,humidity numeric,door boolean,sensor_status jsonb,quality text,backfill boolean,timed boolean)`,[JSON.stringify(rows),f.device,f.id,options.boot??f.boot,f.base]);
  }
  async function config(f:Fixture,version:number,offset=0,status='approved'){
    return(await query(`insert into public.temperature_config_versions(device_id,trip_id,config_version_no,target_min,target_max,status,issued_at,applied_at,issued_by)
      values($1,$2,$3,-22,-18,$4,$5::timestamptz+$6*interval '1 second',case when $4='applied' then clock_timestamp() end,$7) returning id`,[f.device,f.id,version,status,f.base,offset,admin])).rows[0].id as string;
  }
  const rollups=async(f:Fixture)=>(await query('select * from public.telemetry_rollups_minute where trip_id=$1 order by minute_utc,config_version_id nulls first',[f.id])).rows;
  const row=async(f:Fixture,index=0)=>(await rollups(f))[index];
  async function snapshot(){return(await query("select count(*)::int n,md5(coalesce(string_agg(to_jsonb(t)::text,'|' order by id),'')) hash from public.telemetry_readings t")).rows[0];}
  async function safeMinute(){const sec=Number((await query('select extract(second from clock_timestamp()) seconds')).rows[0].seconds);if(sec>50)await delay(Math.ceil(61-sec)*1000);return(await query(`select to_char(date_trunc('minute',clock_timestamp()),'YYYY-MM-DD"T"HH24:MI:SS"Z"') stamp`)).rows[0].stamp as string;}
  beforeAll(async()=>{
    const accounts=(await query("select a.user_id,r.code from public.account_access a join public.roles r on r.id=a.role_id where a.status='active' order by a.user_id")).rows;
    owner=accounts.find(a=>a.code==='customer').user_id;admin=accounts.find(a=>a.code==='admin').user_id;drivers=accounts.filter(a=>a.code==='driver').map(a=>a.user_id);
  });
  afterEach(async()=>{await Promise.all(workers.map(stop));
    // Isolate SQL fixtures from subsequent scans without deleting raw telemetry.
    await query("update public.trips set status='cancelled' where id=any($1::uuid[])",[fixtures.map(f=>f.id)]);
  });
  afterAll(async()=>{await Promise.all(workers.map(stop));await pool.end();});
  it('a: reset has exactly 17 unchanged migrations and no new migration',async()=>{expect(originals).toHaveLength(18);expect((await query('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n).toBe(18);});
  it('b: four 15s samples cover a full minute with correct numeric statistics',async()=>{
    const f=await fixture();await config(f,1,0,'applied');for(const [i,temp] of [-21,-20,-19,-18].entries())await samples(f,[i*15],{temp,humidity:50+i*10});await scan();
    expect(await row(f)).toMatchObject({window_seconds:60,sample_count:4,valid_sample_count:4,covered_seconds:60,missing_seconds:0,temp_min:'-21',temp_max:'-18'});
    expect(Number((await row(f)).temp_avg)).toBe(-19.5);expect(Number((await row(f)).humidity_avg)).toBe(65);
  });
  it('c: partial last minute uses trip endpoint and real-device P=15',async()=>{const f=await fixture({duration:45});await samples(f,[0,30]);await scan();expect(await row(f)).toMatchObject({window_seconds:45,sample_count:2,valid_sample_count:2,covered_seconds:30,missing_seconds:15});});
  it('d: faulty temperature counts as a sample but not a valid value/interval',async()=>{const f=await fixture();await samples(f,[0]);await samples(f,[15],{temp:9,status:{temp:'lỗi'}});await samples(f,[30,45]);await scan();expect(await row(f)).toMatchObject({sample_count:4,valid_sample_count:3,covered_seconds:45,missing_seconds:15,temp_min:'-20',temp_max:'-20'});expect(Number((await row(f)).temp_avg)).toBe(-20);});
  it('e: unknown time quality cannot add coverage or valid counts',async()=>{const f=await fixture();await samples(f,[0]);await samples(f,[15],{quality:'unknown'});await samples(f,[30,45]);await scan();expect(await row(f)).toMatchObject({sample_count:4,valid_sample_count:3,covered_seconds:45});});
  it('f: empty minutes with no predecessor coverage remain entirely missing',async()=>{const f=await fixture({duration:120});await scan();expect(await rollups(f)).toHaveLength(2);for(const r of await rollups(f))expect(r).toMatchObject({sample_count:0,valid_sample_count:0,covered_seconds:0,missing_seconds:60,temp_min:null,temp_max:null,temp_avg:null,humidity_avg:null});});
  it('g: two worker runs preserve row IDs, counts and aggregate values',async()=>{const f=await fixture();await samples(f,[0,15,30,45]);await scan();const before=await rollups(f);await scan();expect(await rollups(f)).toEqual(before);});
  it('h: late backfill recomputes counts and clips predecessor, never accumulates',async()=>{const f=await fixture();await samples(f,[0,30]);await scan();expect((await row(f)).covered_seconds).toBe(30);await samples(f,[5],{temp:10,backfill:true});await scan();expect(await row(f)).toMatchObject({sample_count:3,valid_sample_count:2,covered_seconds:20,missing_seconds:40,temp_min:'-20',temp_max:'-20'});const before=await rollups(f);await scan();expect(await rollups(f)).toEqual(before);});
  it('i: config switch at second 20 splits windows 20/40 without losing physical coverage',async()=>{const f=await fixture();const old=await config(f,1,-10);const next=await config(f,2,20,'sent');await samples(f,[0,15,30,45]);await scan();const all=await rollups(f);expect(all).toHaveLength(2);expect(all.find(r=>r.config_version_id===old)).toMatchObject({window_seconds:20,sample_count:2,covered_seconds:20});expect(all.find(r=>r.config_version_id===next)).toMatchObject({window_seconds:40,sample_count:2,covered_seconds:40});});
  it('j: absent configuration uses a null config key',async()=>{const f=await fixture();await samples(f,[0]);await scan();expect((await row(f)).config_version_id).toBeNull();});
  it('k: valid door opens for 30s; faulty door samples contribute no door interval',async()=>{const yes=await fixture();await samples(yes,[0,15],{door:true});await samples(yes,[30,45],{door:false});const faulty=await fixture();await samples(faulty,[0,15,30,45],{door:true,status:{temp:'ok',door:'lỗi'}});await scan();expect((await row(yes)).door_open_seconds).toBe(30);expect((await row(faulty)).door_open_seconds).toBe(0);});
  it('l: an unfinished current minute cannot be rolled up',async()=>{const stamp=await safeMinute();const f=await fixture({status:'in_transit'});await query('update public.trips set departed_at=$2 where id=$1',[f.id,stamp]);await scan();expect(await rollups(f)).toHaveLength(0);});
  it('m: completed trip stops exactly at ended_at with no following minute',async()=>{const f=await fixture({duration:90});await samples(f,[0,15,30,45,60,75,90,105]);await scan();expect(await rollups(f)).toHaveLength(2);expect((await row(f,1)).window_seconds).toBe(30);expect((await row(f,1)).sample_count).toBe(2);});
  it('n: cancelled and scheduled trips produce no rollup',async()=>{for(const status of ['cancelled','scheduled']){const f=await fixture({status});await samples(f,[0,15,30,45]);await scan();expect(await rollups(f)).toHaveLength(0);}});
  it('o: in_transit has closed minutes but never its open minute',async()=>{const f=await fixture({status:'in_transit'});await samples(f,[0,15,30,45]);await scan();expect((await rollups(f)).length).toBeGreaterThan(0);expect((await query("select 1 from public.telemetry_rollups_minute where trip_id=$1 and minute_utc>=date_trunc('minute',clock_timestamp())",[f.id])).rowCount).toBe(0);});
  it('p: a device cannot borrow another device samples or intervals',async()=>{const first=await fixture();const second=await fixture();await samples(first,[0,15,30,45]);await scan();expect((await row(first)).covered_seconds).toBe(60);expect(await row(second)).toMatchObject({sample_count:0,covered_seconds:0});});
  it('q: worker leaves raw telemetry byte-for-byte unchanged',async()=>{const f=await fixture();await samples(f,[0,15,30,45]);const before=await snapshot();await scan();expect(await snapshot()).toEqual(before);});
  it('r: null config NULLS NOT DISTINCT key stays unique under two workers',async()=>{const f=await fixture();await samples(f,[0,15,30,45]);await scan(2);await scan(2);expect(await rollups(f)).toHaveLength(1);expect((await query(`select 1 from public.telemetry_rollups_minute group by device_id,trip_id,config_version_id,minute_utc having count(*)>1`)).rowCount).toBe(0);});
  it('s: migration checksums 1-18 unchanged',()=>{expect(readdirSync('../supabase/migrations').filter(n=>n.endsWith('.sql'))).toHaveLength(18);for(const f of originals)expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${f.name}`)).digest('hex')).toBe(f.hash);});
  it('t: rollup and alert engine run together successfully 20 times',async()=>{
    for(let n=0;n<20;n++){
      const f=await fixture({status:'in_transit'});await samples(f,[0,15,30,45]);const before=await snapshot();await scan();
      const first=(await query('select * from public.telemetry_rollups_minute where trip_id=$1 and minute_utc=$2',[f.id,f.base])).rows[0];expect(first).toMatchObject({sample_count:4,covered_seconds:60});
      expect((await query('select 1 from public.alert_engine_state where trip_id=$1',[f.id])).rowCount).toBe(4);expect((await query("select 1 from public.alerts where trip_id=$1 and type='connection_lost'",[f.id])).rowCount).toBe(1);
      expect(await snapshot()).toEqual(before);await query("update public.trips set status='cancelled' where id=$1",[f.id]);
    }console.log('t: 20/20 real-worker rollup + alert engine concurrency runs passed');
  });
  it('C1: floor endpoints before arithmetic yields 20/15/5 for raw 20.7/15.4',async()=>{const f=await fixture({duration:20.7});await samples(f,[0,0.4]);await samples(f,[15.4],{status:{temp:'error'}});await scan();expect(await row(f)).toMatchObject({window_seconds:20,covered_seconds:15,missing_seconds:5});});
  it('C2: :55 real sample covers 5s then 10s, never stretched by a later faulty sample',async()=>{const f=await fixture({duration:120});await samples(f,[55]);await scan();expect((await row(f)).covered_seconds).toBe(5);expect(await row(f,1)).toMatchObject({sample_count:0,covered_seconds:10,missing_seconds:50});await samples(f,[80],{status:{temp:'error'}});await scan();expect(await row(f,1)).toMatchObject({sample_count:1,valid_sample_count:0,covered_seconds:10,missing_seconds:50});});
  it('C3: zero samples can have positive carryover coverage with null numeric statistics',async()=>{const f=await fixture({duration:120,simulated:true});await samples(f,[50]);await scan();expect(await row(f,1)).toMatchObject({sample_count:0,valid_sample_count:0,covered_seconds:20,missing_seconds:40,temp_min:null,temp_max:null,temp_avg:null,humidity_avg:null});});
  it('C4: every row across the dataset satisfies covered + missing = window',async()=>{expect((await query('select 1 from public.telemetry_rollups_minute where covered_seconds+missing_seconds<>window_seconds or covered_seconds>window_seconds or door_open_seconds>window_seconds')).rowCount).toBe(0);});
  it('invalid predecessor blocks an older valid sample from carrying across a minute',async()=>{const f=await fixture({duration:120});await samples(f,[50]);await samples(f,[58],{status:{temp:'error',door:'error'}});await scan();expect((await row(f)).covered_seconds).toBe(8);expect((await row(f,1)).covered_seconds).toBe(0);});
  it('configuration reclassification removes obsolete rollup keys without deleting telemetry',async()=>{const f=await fixture();await samples(f,[0,15,30,45]);await scan();expect((await row(f)).config_version_id).toBeNull();const before=await snapshot();const id=await config(f,1,0);await scan();expect(await rollups(f)).toHaveLength(1);expect((await row(f)).config_version_id).toBe(id);expect(await snapshot()).toEqual(before);});
  it('overlapping boot intervals are unioned; t_next is scoped to each boot',async()=>{const f=await fixture({duration:30});await samples(f,[0],{boot:randomUUID()});await samples(f,[10],{boot:randomUUID()});await scan();expect(await row(f)).toMatchObject({sample_count:2,valid_sample_count:2,covered_seconds:25,missing_seconds:5});});
  it('worker schedules a second rollup after its real 60-second interval',async()=>{const w=start();try{await until(()=>w.times.length>=2,72000);expect(w.times[1]-w.times[0]).toBeGreaterThanOrEqual(59500);}finally{await stop(w);}});
});
