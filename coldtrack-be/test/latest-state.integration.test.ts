import { beforeAll, afterAll, describe, it, expect, jest } from '@jest/globals';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parse } from 'dotenv';
import { connectAsync, type MqttClient } from 'mqtt';
import pg from 'pg';
import { Ingest } from '../apps/ingest/src/ingest.js';

jest.setTimeout(30000);
describe('latest state 3.2: real PostgreSQL and Mosquitto TLS', () => {
  const env = {...parse(readFileSync('../.env')), ...process.env};
  const svc = parse(readFileSync('secrets/services/svc-ingest.env'));
  const pool = new pg.Pool({connectionString:env.DATABASE_URL,max:8});
  const clients: Record<string,MqttClient> = {};
  const ids: Record<string,string> = {};
  const logs: Array<Record<string,unknown>> = [];
  const acks: string[] = [];
  const hashes = readdirSync('../supabase/migrations').sort().slice(0,13).map(name=>({name,hash:createHash('sha256').update(readFileSync(`../supabase/migrations/${name}`)).digest('hex')}));
  let child: ChildProcess; let tail=''; let boot=randomUUID(); let conn=randomUUID(); let session=1;
  async function until(check:()=>boolean|Promise<boolean>) {for(let n=0;n<300;n++){if(await check())return;await delay(30);}throw new Error('Observation timed out');}
  const state=async(code='SIM-01')=>(await pool.query('select * from public.device_latest_state where device_id=$1',[ids[code]])).rows[0];
  const boots=async()=>(await pool.query('select * from public.device_boots where device_id=$1 order by id',[ids['SIM-01']])).rows;
  const send=async(suffix:string,data:unknown,code='SIM-01')=>clients[code].publishAsync(`devices/${code}/${suffix}`,JSON.stringify(data),{qos:1});
  const sample=(seq:number,b=boot,code='SIM-01')=>({schema_version:1,device_code:code,message_id:randomUUID(),boot_id:b,sequence_no:seq,monotonic_ms:seq*15000,
    measured_at_device:new Date().toISOString(),time_source:'gps',time_quality:'good',is_backfill:false,temperature_c:-20+seq/100,humidity_pct:60,door_open:false,
    gps:{fix:true,lat:10,lng:106},relay_state:'on',control_mode:'auto',manual_expires_at:null,config_version_no:1,sensor_status:{temp:'ok'}});
  async function reading(data:ReturnType<typeof sample>){await send('telemetry',data,data.device_code);await until(()=>acks.includes(data.message_id));return data;}
  const online=(seq=session,b=boot,c=conn)=>({schema_version:1,device_code:'SIM-01',state:'online',boot_id:b,connection_boot_id:b,connection_id:c,session_seq:seq});
  async function status(data:unknown){const n=logs.length;await send('status',data);await until(()=>logs.slice(n).some(r=>r.topic==='devices/SIM-01/status'));}
  const sensors=(s:Record<string,unknown>)=>Object.fromEntries(['active_boot_id','last_sequence_no','last_fresh_sample_at','temperature_c','humidity_pct','door_open','gps_fix','lat','lng','relay_state','control_mode','manual_expires_at','config_version_no'].map(k=>[k,s[k]]));
  beforeAll(async()=>{
    for(const code of ['SIM-01','SIM-02']){
      ids[code]=(await pool.query('select id from public.devices where device_code=$1',[code])).rows[0].id;
      await pool.query('delete from public.device_latest_state where device_id=$1',[ids[code]]);
      const secret=parse(readFileSync(`secrets/devices/${code}.env`));
      clients[code]=await connectAsync('mqtts://127.0.0.1:8883',{ca:readFileSync('infra/mosquitto/certs/ca.crt'),rejectUnauthorized:true,username:code,password:secret.DEVICE_PASSWORD,reconnectPeriod:0,protocolVersion:5});
      clients[code].on('message',(_,bytes)=>acks.push(JSON.parse(bytes.toString()).message_id));
      await clients[code].subscribeAsync(`devices/${code}/sync-acks`,{qos:1});
      await clients[code].publishAsync(`devices/${code}/status`,'',{qos:1,retain:true});
    }
    child=spawn(process.execPath,[resolve('.test-dist/apps/ingest/src/main.js')],{env:{...env,...svc,MQTT_URL:'mqtts://127.0.0.1:8883',MQTT_CA_FILE:resolve('infra/mosquitto/certs/ca.crt')},stdio:['ignore','pipe','pipe']});
    child.stdout!.on('data',bytes=>{tail+=String(bytes);const lines=tail.split('\n');tail=lines.pop()!;for(const line of lines){try{logs.push(JSON.parse(line));}catch{/* ignore non JSON */}}});
    await until(()=>logs.some(r=>r.event==='ingest_ready'));
  });
  afterAll(async()=>{if(child&&child.exitCode===null)await new Promise<void>(r=>{child.once('exit',()=>r());child.kill();});await Promise.all(Object.values(clients).map(c=>c.endAsync()));await pool.end();});
  it('a: 15 migrations and one-active partial unique index',async()=>{
    expect((await pool.query('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n).toBe(15);
    expect((await pool.query("select indexdef from pg_indexes where indexname='device_boots_one_active_per_device_idx'")).rows[0].indexdef).toMatch(/UNIQUE.*WHERE.*active/);
  });
  it('b: online session 1 then first live creates active boot and fresh latest',async()=>{
    await status(online());const data=await reading(sample(1));const s=await state();
    expect(s).toMatchObject({active_boot_id:boot,last_sequence_no:'1',last_session_seq:'1',temperature_c:String(data.temperature_c),connection_id:conn});
    expect(s.last_received_at).toBeInstanceOf(Date);expect(s.last_fresh_sample_at.toISOString()).toBe(data.measured_at_device);
    expect(await boots()).toHaveLength(1);expect((await boots())[0].status).toBe('active');
  });
  it('c: higher advances; lower persists; duplicate reacks; sequence collision drops',async()=>{
    const high=await reading(sample(4));const before=sensors(await state());await reading(sample(2));expect(sensors(await state())).toEqual(before);
    const n=acks.filter(id=>id===high.message_id).length;await send('telemetry',high);await until(()=>acks.filter(id=>id===high.message_id).length>n);expect(sensors(await state())).toEqual(before);
    const collision=sample(4);await send('telemetry',collision);await until(()=>logs.some(r=>r.event==='sequence_conflict'&&r.message_id===collision.message_id));
    expect(acks).not.toContain(collision.message_id);expect((await pool.query('select 1 from public.telemetry_readings where message_id=$1',[collision.message_id])).rowCount).toBe(0);
    expect((await state()).last_sequence_no).toBe('4');
  });
  it('d: accepted new online followed by live replaces boot, sequence resets',async()=>{
    boot=randomUUID();conn=randomUUID();session++;await status(online());await reading(sample(1));
    expect(await state()).toMatchObject({active_boot_id:boot,last_sequence_no:'1',last_session_seq:'2'});
    expect((await boots()).map(b=>b.status)).toEqual(['ended','active']);expect((await boots())[0]).toMatchObject({end_reason:'replaced',ended_at:expect.any(Date)});
  });
  it('e: old/equal online leaves every field unchanged',async()=>{const before=await state();for(const seq of [1,2])await status(online(seq,randomUUID(),randomUUID()));expect(await state()).toEqual(before);});
  it('f: foreign offline ignored',async()=>{const before=await state();await status({...online(),state:'offline',connection_id:randomUUID()});expect(await state()).toEqual(before);});
  it('g: current offline preserves active boot',async()=>{await status({...online(),state:'offline'});expect((await state()).connection_state).toBe('offline');expect((await boots()).at(-1).status).toBe('active');session++;await status(online());});
  it('h: online missing/invalid session ignored and logged',async()=>{const before=await state();for(const seq of [undefined,-1,0.5,'4'])await status({...online(),session_seq:seq});expect(await state()).toEqual(before);expect(logs.some(r=>r.reason==='invalid_schema')).toBe(true);});
  it('i: unconfirmed live persists without boot/latest sensor changes',async()=>{const before=sensors(await state());const count=(await boots()).length;await reading(sample(1,randomUUID()));expect(sensors(await state())).toEqual(before);expect(await boots()).toHaveLength(count);expect(logs.some(r=>r.event==='unconfirmed_boot')).toBe(true);});
  it('j: ended boot never reopens even with matching accepted online',async()=>{const old=(await boots())[0].boot_id;const before=sensors(await state());session++;await status(online(session,old,randomUUID()));await reading(sample(10,old));expect(sensors(await state())).toEqual(before);expect((await boots())[0].status).toBe('ended');session++;await status(online());});
  it('k: unseen backfill does not create/switch boot or refresh sensors',async()=>{const before=await state();const count=(await boots()).length;await delay(10);await reading({...sample(99,randomUUID()),is_backfill:true});const after=await state();expect(sensors(after)).toEqual(sensors(before));expect(after.last_received_at.getTime()).toBeGreaterThan(before.last_received_at.getTime());expect(await boots()).toHaveLength(count);});
  it('l: unknown quality and null measured time preserve freshness',async()=>{const fresh=(await state()).last_fresh_sample_at;await reading({...sample(2),time_quality:'unknown'});await reading({...sample(3),time_source:'unknown',time_quality:'unknown',measured_at_device:null} as unknown as ReturnType<typeof sample>);expect((await state()).last_fresh_sample_at).toEqual(fresh);});
  it('m: exact duplicate does not change any latest field',async()=>{const data=await reading(sample(4));const before=await state();const n=acks.filter(id=>id===data.message_id).length;await send('telemetry',data);await until(()=>acks.filter(id=>id===data.message_id).length>n);expect(await state()).toEqual(before);expect((await pool.query('select 1 from public.telemetry_readings where message_id=$1',[data.message_id])).rowCount).toBe(1);});
  it('n: two real concurrent transactions, sequences 5/6, 20 runs',async()=>{
    // Separate ingest instances/pool connections exercise DB locking; MQTT samples also traverse the real process.
    const ingests=[new Ingest(pool,r=>logs.push(r)),new Ingest(pool,r=>logs.push(r))];
    for(let n=0;n<20;n++){
      boot=randomUUID();conn=randomUUID();session++;await status(online());await reading(sample(1));
      const data=[sample(5),sample(6)];if(n%2)data.reverse();
      const result=await Promise.all(data.map((d,i)=>ingests[i].accept('devices/SIM-01/telemetry',Buffer.from(JSON.stringify(d)))));
      expect(result.every(Boolean)).toBe(true);expect((await state()).last_sequence_no).toBe('6');
      const s=await state();expect(s.temperature_c).toBe('-19.94');
    }
    console.log('n: 20/20 concurrent runs passed');
  });
  it('o: concurrent online converges to higher session; only matching boot can activate',async()=>{
    const low=online(++session,randomUUID(),randomUUID());const high=online(++session,randomUUID(),randomUUID());
    await Promise.all([high,low].map(d=>new Ingest(pool,r=>logs.push(r)).accept('devices/SIM-01/status',Buffer.from(JSON.stringify(d)))));
    expect(await state()).toMatchObject({last_session_seq:String(high.session_seq),connection_id:high.connection_id});
    await reading(sample(1,low.boot_id));await reading(sample(1,high.boot_id));
    expect((await boots()).filter(b=>b.status==='active')).toHaveLength(1);expect((await state()).active_boot_id).toBe(high.boot_id);boot=high.boot_id;conn=high.connection_id;
  });
  it('p: SIM-02 is unchanged by SIM-01',async()=>{await reading(sample(1,randomUUID(),'SIM-02'));const before=await state('SIM-02');await reading(sample(2));expect(await state('SIM-02')).toEqual(before);});
  it('q: latest matches stored active boot/sequence sample',async()=>{const s=await state();const row=(await pool.query('select temperature_c from public.telemetry_readings where device_id=$1 and boot_id=$2 and sequence_no=$3',[ids['SIM-01'],s.active_boot_id,s.last_sequence_no])).rows[0];expect(s.temperature_c).toBe(row.temperature_c);});
  it('r: failure after telemetry insert rolls back reading, latest and boot replacement',async()=>{
    const next=randomUUID();session++;await status(online(session,next,randomUUID()));const before=await state();const history=await boots();const data=sample(1,next);
    await pool.query(`alter table public.device_latest_state add constraint be32_fail_after_insert check(active_boot_id <> '${next}'::uuid) not valid`);
    try{await send('telemetry',data);await until(()=>logs.some(r=>r.event==='transaction_failed'&&r.message_id===data.message_id));expect(await state()).toEqual(before);expect(await boots()).toEqual(history);expect((await pool.query('select 1 from public.telemetry_readings where message_id=$1',[data.message_id])).rowCount).toBe(0);expect(acks).not.toContain(data.message_id);}
    finally{await pool.query('alter table public.device_latest_state drop constraint be32_fail_after_insert');}
  });
  it('s: anon/authenticated cannot read or write boot history',async()=>{for(const role of ['anon','authenticated']){const db=await pool.connect();try{await db.query('begin');await db.query(`set local role ${role}`);await expect(db.query('select * from public.device_boots')).rejects.toMatchObject({code:'42501'});await db.query('rollback');await db.query('begin');await db.query(`set local role ${role}`);await expect(db.query("insert into public.device_boots(device_id,boot_id,status) values($1,$2,'active')",[ids['SIM-01'],randomUUID()])).rejects.toMatchObject({code:'42501'});}finally{await db.query('rollback');db.release();}}});
  it('t: migrations 1-13 unchanged',()=>{expect(hashes).toHaveLength(13);for(const f of hashes)expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${f.name}`)).digest('hex')).toBe(f.hash);});
});
