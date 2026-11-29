import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createConnection, createServer, type Socket } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { parse } from 'dotenv';
import { connectAsync, type IClientOptions, type MqttClient } from 'mqtt';
import pg from 'pg';

jest.setTimeout(45000);
type Packet = { schema_version: number; device_code: string; kind: string; message_id: string };
type Receipt = { ack: Packet; visible: Promise<number | null> };
const exec = promisify(execFile);

describe('ingest 3.1 (real PostgreSQL and Mosquitto TLS; no DB/MQTT mocks)', () => {
  const env = { ...parse(readFileSync('../.env')), ...process.env };
  const svc = parse(readFileSync('secrets/services/svc-ingest.env'));
  const ca = readFileSync('infra/mosquitto/certs/ca.crt');
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 6 });
  const devices: Record<string,{id:string;vehicle_id:string}> = {};
  const clients: MqttClient[] = []; const peers: Record<string,MqttClient> = {};
  const receipts: Receipt[] = []; const records: Array<Record<string,unknown>> = [];
  const commands: string[] = []; let child: ChildProcess | undefined; let stdout=''; let tail=''; let admin:string; let driver:string; let customer:string;
  const sockets = new Set<Socket>(); let intercept: ((socket:Socket)=>Promise<void>) | undefined; let blocked=false;
  // A TCP forwarder preserves end-to-end TLS to the REAL broker. The loss test
  // cuts only the next new sync-ack connection after ingestion has committed.
  const proxy = createServer(socket => {
    socket.on('error',()=>undefined);sockets.add(socket);socket.on('close',()=>sockets.delete(socket));
    if(blocked){socket.destroy();return;}
    if(intercept){const once=intercept;intercept=undefined;void once(socket);return;}
    const remote=createConnection({host:'127.0.0.1',port:8883});remote.on('error',()=>socket.destroy());
    sockets.add(remote);remote.on('close',()=>{sockets.delete(remote);socket.destroy();});socket.on('close',()=>remote.destroy());
    socket.pipe(remote).pipe(socket);
  });
  const oldMigrations=readdirSync('../supabase/migrations').filter(name=>name.endsWith('.sql')&&!name.endsWith('_device_connection_state.sql')&&!name.endsWith('_device_boots.sql')&&!name.endsWith('_latest_session_seq.sql')&&!name.endsWith('_alert_engine_state.sql'))
    .map(name=>({name,hash:createHash('sha256').update(readFileSync(`../supabase/migrations/${name}`)).digest('hex')}));
  const docker=async(...args:string[])=>{await exec('docker',['compose',...args],{timeout:20000});};
  async function until(check:()=>boolean|Promise<boolean>,timeout=6000){
    const end=Date.now()+timeout;while(Date.now()<end){if(await check())return;await delay(30);}throw new Error('Timed out waiting for real ingest observation');
  }
  const countAck=(id:string,code='SIM-01')=>receipts.filter(r=>r.ack.message_id===id&&r.ack.device_code===code).length;
  async function ack(id:string,kind='telemetry',code='SIM-01',after=0){
    await until(()=>countAck(id,code)>after);const receipt=receipts.filter(r=>r.ack.message_id===id&&r.ack.device_code===code).at(-1)!;
    expect(receipt.ack).toEqual({schema_version:1,device_code:code,kind,message_id:id});expect(await receipt.visible).toBe(1);return receipt;
  }
  const logSeen=(event:string,id?:string)=>records.some(r=>r.event===event&&(id===undefined||r.message_id===id));
  const publish=(suffix:string,body:unknown,code='SIM-01',retain=false)=>peers[code].publishAsync(`devices/${code}/${suffix}`,
    typeof body==='string'?body:JSON.stringify(body),{qos:1,retain});
  const number=async(sql:string,params:unknown[]=[])=>Number((await pool.query(sql,params)).rows[0].n);
  async function device(code:string,will?:IClientOptions['will']){
    const secret=parse(readFileSync(`secrets/devices/${code}.env`));
    const client=await connectAsync('mqtts://127.0.0.1:8883',{ca,rejectUnauthorized:true,username:code,password:secret.DEVICE_PASSWORD,
      protocolVersion:5,reconnectPeriod:0,connectTimeout:2000,will});
    clients.push(client);client.on('error',()=>undefined);
    if(!will){
      client.on('message',(_,bytes,packet)=>{
        const value=JSON.parse(bytes.toString()) as Packet;
        expect(packet.retain).toBe(false);expect(packet.qos).toBe(1);
        const visible=value.kind==='telemetry'?pool.query('select message_id from public.telemetry_readings where message_id=$1 and device_id=$2',[value.message_id,devices[code].id])
          :value.kind==='event'?pool.query('select event_id from public.device_events where event_id=$1 and device_id=$2',[value.message_id,devices[code].id])
            :pool.query('select ack_id from public.device_command_acks where ack_id=$1 and device_id=$2',[value.message_id,devices[code].id]);
        receipts.push({ack:value,visible:visible.then(result=>result.rowCount)});
      });
      await client.subscribeAsync(`devices/${code}/sync-acks`,{qos:1});
    }
    return client;
  }
  const close=async(client:MqttClient)=>{if(!client.disconnected)await client.endAsync(true);};
  async function reconnectDevices(){
    await Promise.all(clients.splice(0).map(close));
    for(const code of ['SIM-01','SIM-02'])for(let i=0;;i++){try{peers[code]=await device(code);break;}catch{if(i>20)throw new Error('Broker did not recover');await delay(150);}}
  }
  const telemetry=(code='SIM-01')=>({schema_version:1,device_code:code,message_id:randomUUID(),boot_id:randomUUID(),sequence_no:42,
    monotonic_ms:123456,measured_at_device:'2026-11-29T00:00:00.123456Z',time_source:'gps',time_quality:'good',is_backfill:false,
    config_version_no:1,temperature_c:-20,humidity_pct:62.1,door_open:false,relay_state:'off',control_mode:'auto',manual_expires_at:null,
    gps:{fix:true,lat:10.7769,lng:106.7009},sensor_status:{temp:'ok'}});
  const reading=async(id:string)=>(await pool.query('select * from public.telemetry_readings where message_id=$1',[id])).rows[0];
  async function sendReading(code='SIM-01') {const data=telemetry(code);await publish('telemetry',data,code);await ack(data.message_id,'telemetry',code);return data;}
  async function command(type='set_target_range',status='sent',code='SIM-01'){
    const trip=randomUUID();const shipment=randomUUID();const id=randomUUID();const device=devices[code];
    await pool.query("insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,'be31-fixture',-20,-18,'completed')",[shipment,customer]);
    await pool.query(`insert into public.trips(id,shipment_id,device_id,vehicle_id,driver_id,status,departed_at,completed_at,manual_off_issued_seconds)
      values($1,$2,$3,$4,$5,'completed',now()-interval '1 hour',now(),600)`,[trip,shipment,device.id,device.vehicle_id,driver]);
    const issued=new Date(Date.now()-(status==='timed_out'?60000:0));let config:string|null=null;
    if(type==='set_target_range'){
      config=randomUUID();const next=(await pool.query('update public.devices set next_config_version_no=next_config_version_no+1 where id=$1 returning next_config_version_no-1 n',[device.id])).rows[0].n;
      await pool.query(`insert into public.temperature_config_versions(id,device_id,trip_id,config_version_no,target_min,target_max,status,issued_by,issued_at,failure_reason)
        values($1,$2,$3,$4,-20,-18,$5,$6,$7,$8)`,[config,device.id,trip,next,status==='timed_out'?'failed':'sent',admin,issued,status==='timed_out'?'expired':null]);
    }
    const expires=new Date(issued.getTime()+30000);
    await pool.query(`insert into public.device_commands(command_id,device_id,trip_id,type,config_version_id,state,duration_seconds,payload,issued_by,issued_at,expires_at,status,failure_reason)
      values($1,$2,$3,$4,$5,$6,$7,'{}',$8,$9,$10,$11,$12)`,[id,device.id,trip,type,config,type==='set_relay_manual'?'off':null,type==='set_relay_manual'?600:null,admin,issued,expires,status,
      status==='timed_out'?'expired':status==='failed'?'publish_failed':null]);
    commands.push(id);return{id,config,trip};
  }
  const cmdState=async(id:string)=>(await pool.query('select * from public.device_commands where command_id=$1',[id])).rows[0];
  const commandAck=(id:string,result='applied',code='SIM-01')=>({schema_version:1,device_code:code,ack_id:randomUUID(),command_id:id,result,
    ...(result==='rejected'?{reason:'min_switch_interval',retry_after_seconds:20}:{})});
  beforeAll(async()=>{
    for(const code of ['SIM-01','SIM-02'])devices[code]=(await pool.query('select id,vehicle_id from public.devices where device_code=$1 and is_simulated=true',[code])).rows[0];
    for(const role of ['admin','driver','customer']){
      const id=(await pool.query("select a.user_id from public.account_access a join public.roles r on r.id=a.role_id where r.code=$1 and a.status='active' limit 1",[role])).rows[0].user_id;
      if(role==='admin')admin=id;else if(role==='driver')driver=id;else customer=id;
    }
    await new Promise<void>(resolve=>proxy.listen(0,'127.0.0.1',resolve));const address=proxy.address();if(!address||typeof address==='string')throw new Error('Proxy not listening');
    child=spawn(process.execPath,[resolve('.test-dist/apps/ingest/src/main.js')],{env:{...env,...svc,MQTT_URL:`mqtts://127.0.0.1:${address.port}`,MQTT_CA_FILE:resolve('infra/mosquitto/certs/ca.crt')},stdio:['ignore','pipe','pipe']});
    child.stdout?.on('data',bytes=>{stdout+=String(bytes);tail+=String(bytes);const lines=tail.split('\n');tail=lines.pop()!;for(const line of lines){try{records.push(JSON.parse(line));}catch{/* no raw output in test failures */}}});
    child.stderr?.on('data',bytes=>{stdout+=String(bytes);});
    await until(()=>logSeen('ingest_ready'),12000);await reconnectDevices();
  },30000);
  afterEach(async()=>{
    await pool.query("update public.device_commands set status='failed',failure_reason='internal_error' where command_id=any($1::uuid[]) and status in ('queued','sent')",[commands]);
  });
  afterAll(async()=>{
    if(child&&child.exitCode===null&&child.signalCode===null)await new Promise<void>(resolve=>{child!.once('exit',()=>resolve());child!.kill();});
    await Promise.all(clients.splice(0).map(close));for(const socket of sockets)socket.destroy();await new Promise<void>(resolve=>proxy.close(()=>resolve()));await pool.end();
  });

  it('a,u: 16 migrations including 3.2; old 12 checksums unchanged',async()=>{
    expect(await number('select count(*)::int n from supabase_migrations.schema_migrations')).toBe(16);
    expect(oldMigrations).toHaveLength(12);expect(readdirSync('../supabase/migrations').filter(n=>n.endsWith('_device_connection_state.sql'))).toHaveLength(1);
    for(const file of oldMigrations)expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${file.name}`)).digest('hex')).toBe(file.hash);
    expect((await pool.query("select has_table_privilege('authenticated','public.device_latest_state','INSERT,UPDATE,DELETE') allowed")).rows[0].allowed).toBe(false);
  });
  it('b: telemetry sync-ack kind/ID only after row is visible from another DB connection',async()=>{
    const data=await sendReading();const row=await reading(data.message_id);
    expect(row).toMatchObject({device_id:devices['SIM-01'].id,boot_id:data.boot_id,sequence_no:'42',monotonic_ms:'123456',trip_id:null,session_id:null,out_of_range:false});
    expect(row.received_at).toBeInstanceOf(Date);expect(row.is_backfill).toBe(false);
    const receipt=receipts.find(r=>r.ack.message_id===data.message_id)!;expect(await receipt.visible).toBe(1);
    console.log('b actual: independent SELECT saw committed row when telemetry sync-ack arrived');
  });
  it('c: same ID/content, even reordered JSON keys, re-acks without a second row',async()=>{
    const data=await sendReading();const before=countAck(data.message_id);
    const reordered=Object.fromEntries(Object.entries(data).reverse());await publish('telemetry',reordered);await ack(data.message_id,'telemetry','SIM-01',before);
    expect(await number('select count(*)::int n from public.telemetry_readings where message_id=$1',[data.message_id])).toBe(1);
  });
  it('d: same ID with different content conflicts and does not ack',async()=>{
    const data=await sendReading();const count=countAck(data.message_id);await publish('telemetry',{...data,temperature_c:-19});
    await until(()=>logSeen('dedup_conflict',data.message_id));await delay(250);expect(countAck(data.message_id)).toBe(count);expect((await reading(data.message_id)).temperature_c).toBe('-20');
  });
  it('e,s: global message ID cannot be claimed by SIM-02 after SIM-01',async()=>{
    const data=await sendReading();await publish('telemetry',{...data,device_code:'SIM-02'},'SIM-02');await until(()=>logSeen('dedup_conflict',data.message_id));await delay(250);
    expect(countAck(data.message_id,'SIM-02')).toBe(0);expect((await reading(data.message_id)).device_id).toBe(devices['SIM-01'].id);
  });
  it('f: topic/payload code mismatch is dropped without DB write or ack',async()=>{
    const data=telemetry('SIM-02');await publish('telemetry',data);await until(()=>logSeen('dropped',data.message_id));await delay(150);
    expect(await reading(data.message_id)).toBeUndefined();expect(countAck(data.message_id)).toBe(0);
  });
  it('g: broken JSON, missing required field, wrong type are logged and never acknowledged',async()=>{
    const before=records.length;await publish('telemetry','{bad JSON');await until(()=>records.slice(before).some(r=>r.reason==='invalid_json'));
    const missing={...telemetry(),boot_id:undefined};const count=await number('select count(*)::int n from public.telemetry_readings');
    await publish('telemetry',missing);await publish('telemetry',{...telemetry(),sequence_no:'42'});
    await until(()=>records.slice(before).filter(r=>r.reason==='invalid_schema').length>=2);
    expect(await number('select count(*)::int n from public.telemetry_readings')).toBe(count);expect(countAck(missing.message_id)).toBe(0);
  });
  it.each([[-35,true],[-20,false],[-30,false],[10,false],[11,true]])('h: temperature %s persists with out_of_range=%s',async(temp,out)=>{
    const data={...telemetry(),temperature_c:temp};await publish('telemetry',data);await ack(data.message_id);expect((await reading(data.message_id)).out_of_range).toBe(out);
  });
  it('i: unknown time becomes null, never substituted by server receive time',async()=>{
    const data={...telemetry(),time_source:'unknown',time_quality:'unknown'};await publish('telemetry',data);await ack(data.message_id);
    expect((await reading(data.message_id)).measured_at_device).toBeNull();expect((await reading(data.message_id)).received_at).toBeInstanceOf(Date);
  });
  it('old/backfill readings persist without trip/session assignment; reused sequence conflicts',async()=>{
    const first=await sendReading();const second={...first,message_id:randomUUID(),sequence_no:1,is_backfill:true};await publish('telemetry',second);await ack(second.message_id);
    expect(await reading(second.message_id)).toMatchObject({sequence_no:'1',is_backfill:true,trip_id:null,session_id:null});
    const collision={...second,message_id:randomUUID()};await publish('telemetry',collision);await until(()=>logSeen('sequence_conflict',collision.message_id));expect(countAck(collision.message_id)).toBe(0);
    expect(await reading(collision.message_id)).toBeUndefined();
  });
  it('j: event dedup by event_id, kind=event, conflicting payload rejected',async()=>{
    const data={schema_version:1,device_code:'SIM-01',event_id:randomUUID(),type:'door_open',measured_at:'2026-11-29T00:00:00Z',payload:{door:true}};
    await publish('events',data);await ack(data.event_id,'event');await publish('events',data);await ack(data.event_id,'event','SIM-01',1);
    expect(await number('select count(*)::int n from public.device_events where event_id=$1',[data.event_id])).toBe(1);
    await publish('events',{...data,payload:{door:false}});await until(()=>logSeen('dedup_conflict',data.event_id));await delay(150);expect(countAck(data.event_id)).toBe(2);
  });
  it('events may use message_id as their event ID',async()=>{
    const data={schema_version:1,device_code:'SIM-01',message_id:randomUUID(),type:'sensor_error',payload:{temp:'error'}};
    await publish('events',data);await ack(data.message_id,'event');expect(await number('select count(*)::int n from public.device_events where event_id=$1',[data.message_id])).toBe(1);
  });
  it('k: timely applied ACK updates sent command/config, kind=command_ack',async()=>{
    const c=await command();const data=commandAck(c.id);await publish('command-acks',data);await ack(data.ack_id,'command_ack');
    expect((await cmdState(c.id)).status).toBe('acked_applied');const config=(await pool.query('select status,applied_at from public.temperature_config_versions where id=$1',[c.config])).rows[0];
    expect(config.status).toBe('applied');expect(config.applied_at).toBeInstanceOf(Date);
  });
  it('l: rejected ACK fails config with exact reason and preserves retry metadata',async()=>{
    const c=await command();const data=commandAck(c.id,'rejected');await publish('command-acks',data);await ack(data.ack_id,'command_ack');
    expect((await cmdState(c.id)).status).toBe('acked_rejected');expect((await pool.query('select status,failure_reason from public.temperature_config_versions where id=$1',[c.config])).rows[0]).toEqual({status:'failed',failure_reason:'min_switch_interval'});
    expect((await pool.query('select reason,retry_after_seconds from public.device_command_acks where ack_id=$1',[data.ack_id])).rows[0]).toEqual({reason:'min_switch_interval',retry_after_seconds:20});
  });
  it.each(['timed_out','failed','acked_applied','acked_rejected','queued'])('m: ACK on %s is history only',async status=>{
    const c=await command('set_target_range',status);const before=await cmdState(c.id);const config=(await pool.query('select * from public.temperature_config_versions where id=$1',[c.config])).rows[0];
    const data=commandAck(c.id);await publish('command-acks',data);await ack(data.ack_id,'command_ack');
    expect(await cmdState(c.id)).toEqual(before);expect((await pool.query('select * from public.temperature_config_versions where id=$1',[c.config])).rows[0]).toEqual(config);
  });
  it('expired sent command cannot apply an ACK while waiting for publisher timeout sweep',async()=>{
    const c=await command();await pool.query("update public.device_commands set issued_at=now()-interval '1 minute',expires_at=now()-interval '30 seconds' where command_id=$1",[c.id]);
    const data=commandAck(c.id);await publish('command-acks',data);await ack(data.ack_id,'command_ack');expect((await cmdState(c.id)).status).toBe('sent');
  });
  it('n: duplicate ACK re-acks once per delivery without another row; changed content conflicts',async()=>{
    const c=await command();const data=commandAck(c.id);await publish('command-acks',data);await ack(data.ack_id,'command_ack');
    await publish('command-acks',data);await ack(data.ack_id,'command_ack','SIM-01',1);
    expect(await number('select count(*)::int n from public.device_command_acks where device_id=$1 and ack_id=$2',[devices['SIM-01'].id,data.ack_id])).toBe(1);
    await publish('command-acks',{...data,result:'failed'});await until(()=>logSeen('dedup_conflict',data.ack_id));await delay(150);expect(countAck(data.ack_id)).toBe(2);
  });
  it('failed relay ACK uses device_failed without refunding OFF allocation',async()=>{
    const c=await command('set_relay_manual');const data=commandAck(c.id,'failed');await publish('command-acks',data);await ack(data.ack_id,'command_ack');
    expect(await cmdState(c.id)).toMatchObject({status:'failed',failure_reason:'device_failed'});
    expect(await number('select manual_off_issued_seconds n from public.trips where id=$1',[c.trip])).toBe(600);
  });
  it('o: unknown and foreign-device commands never write or sync-ack',async()=>{
    const c=await command('set_target_range','sent','SIM-02');
    for(const id of [randomUUID(),c.id]){
      const data=commandAck(id);await publish('command-acks',data);await until(()=>logSeen('unknown_or_foreign_command',data.ack_id));
      expect(await number('select count(*)::int n from public.device_command_acks where ack_id=$1',[data.ack_id])).toBe(0);expect(countAck(data.ack_id)).toBe(0);
    }
  });
  it('p: online status then actual offline Last Will update only connection columns, never freshness/telemetry or sync-ack',async()=>{
    const active=randomUUID();await pool.query(`insert into public.device_latest_state(device_id,active_boot_id,last_sequence_no,last_fresh_sample_at,temperature_c,humidity_pct,updated_at)
      values($1,$2,99,'2026-01-01',-21,55,now()) on conflict(device_id) do update set active_boot_id=$2,last_sequence_no=99,last_fresh_sample_at='2026-01-01',temperature_c=-21,humidity_pct=55`,[devices['SIM-01'].id,active]);
    const snapshot=async()=>(await pool.query('select active_boot_id,last_sequence_no,last_fresh_sample_at,temperature_c,humidity_pct from public.device_latest_state where device_id=$1',[devices['SIM-01'].id])).rows[0];
    const before=await snapshot();const count=receipts.length;const telemetryCount=await number('select count(*)::int n from public.telemetry_readings');
    const status={schema_version:1,device_code:'SIM-01',boot_id:randomUUID(),connection_id:randomUUID(),connection_boot_id:randomUUID(),session_seq:1,state:'online'};
    const will=await device('SIM-01',{topic:'devices/SIM-01/status',payload:JSON.stringify({...status,state:'offline'}),qos:1,retain:true});
    await will.publishAsync('devices/SIM-01/status',JSON.stringify(status),{qos:1,retain:true});
    await until(async()=> (await pool.query('select connection_state from public.device_latest_state where device_id=$1',[devices['SIM-01'].id])).rows[0].connection_state==='online');
    expect((await pool.query('select connection_id,connection_boot_id,last_received_at from public.device_latest_state where device_id=$1',[devices['SIM-01'].id])).rows[0]).toEqual({connection_id:status.connection_id,connection_boot_id:status.connection_boot_id,last_received_at:expect.any(Date)});
    await close(will);clients.splice(clients.indexOf(will),1);
    await until(async()=> (await pool.query('select connection_state from public.device_latest_state where device_id=$1',[devices['SIM-01'].id])).rows[0].connection_state==='offline');
    expect(await snapshot()).toEqual(before);expect(await number('select count(*)::int n from public.telemetry_readings')).toBe(telemetryCount);expect(receipts).toHaveLength(count);
    await peers['SIM-01'].publishAsync('devices/SIM-01/status','',{qos:1,retain:true});
  });
  it('q: deliberate constraint violation rolls back, no ack; exact resend succeeds once',async()=>{
    const data=telemetry();await pool.query(`alter table public.telemetry_readings add constraint be31_atomic_failure check(message_id<>'${data.message_id}'::uuid) not valid`);
    try{await publish('telemetry',data);await until(()=>logSeen('transaction_failed',data.message_id));expect(await reading(data.message_id)).toBeUndefined();expect(countAck(data.message_id)).toBe(0);}
    finally{await pool.query('alter table public.telemetry_readings drop constraint be31_atomic_failure');}
    await publish('telemetry',data);await ack(data.message_id);expect(await number('select count(*)::int n from public.telemetry_readings where message_id=$1',[data.message_id])).toBe(1);
  });
  it('r: broker is stopped on sync-ack connection AFTER independently observed commit; resend re-acks one stored row',async()=>{
    const data=telemetry();let committed=false;
    const outage=new Promise<void>((resolve,reject)=>{
      intercept=async socket=>{
        try{committed=Boolean(await reading(data.message_id));expect(committed).toBe(true);blocked=true;socket.destroy();await docker('stop','mosquitto');resolve();}
        catch(error){socket.destroy();reject(error);}
      };
    });
    try{
      await publish('telemetry',data);await outage;await until(()=>logSeen('sync_ack_failed',data.message_id));
      expect(committed).toBe(true);expect(await reading(data.message_id)).toBeTruthy();expect(countAck(data.message_id)).toBe(0);
      const ready=records.filter(r=>r.event==='ingest_ready').length;await docker('start','mosquitto');blocked=false;
      await until(()=>records.filter(r=>r.event==='ingest_ready').length>ready,12000);await reconnectDevices();
      await publish('telemetry',data);await ack(data.message_id);expect(await number('select count(*)::int n from public.telemetry_readings where message_id=$1',[data.message_id])).toBe(1);
      console.log('r actual: commit visible before broker stop; no rollback; resend received sync-ack with one stored row');
    }finally{intercept=undefined;blocked=false;await docker('start','mosquitto');}
  },35000);
  it('s: SIM-02 records also cannot be claimed by SIM-01, in reverse direction',async()=>{
    const data=await sendReading('SIM-02');await publish('telemetry',{...data,device_code:'SIM-01'});await until(()=>logSeen('dedup_conflict',data.message_id));await delay(150);
    expect(countAck(data.message_id)).toBe(0);expect((await reading(data.message_id)).device_id).toBe(devices['SIM-02'].id);
  });
  it('t: log contains IDs/device codes, no passwords or complete telemetry payload',async()=>{
    expect(stdout).toContain('"message_id":');expect(stdout).toContain('"device_code":"SIM-01"');expect(stdout).not.toContain(svc.SERVICE_PASSWORD);
    for(const code of ['SIM-01','SIM-02'])expect(stdout).not.toContain(parse(readFileSync(`secrets/devices/${code}.env`)).DEVICE_PASSWORD);
    expect(stdout).not.toContain('"temperature_c":');expect(stdout).not.toContain('"sensor_status":');
  });
});
