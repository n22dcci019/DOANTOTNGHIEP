import 'reflect-metadata';
import { describe,it,expect,jest } from '@jest/globals';
import { Logger,Module,type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { createClient,type SupabaseClient,type RealtimeChannel } from '@supabase/supabase-js';
import { execFileSync,spawn,type ChildProcess } from 'node:child_process';
import { randomUUID,createHash } from 'node:crypto';
import { readFileSync,readdirSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parse } from 'dotenv';
import pg from 'pg';
import { ApiModule,configureApi } from '../libs/api/api.module.js';
import { AlertsModule } from '../apps/api/src/alerts/alerts.module.js';
import { toRealtimeSignal } from '../libs/realtime/signal.js';

@Module({imports:[ConfigModule.forRoot({isGlobal:true,envFilePath:resolve('../.env')}),ApiModule,AlertsModule]})
class RealtimeTestModule {}
jest.setTimeout(240000);
type Signal={id:number;target_user_id:string;source_table:'alerts'|'notifications';source_id:string;event:'INSERT'|'UPDATE';created_at:string};
type Account={id:string;token:string;role:string;client:SupabaseClient;signals:Signal[];channels:RealtimeChannel[]};
describe('3.8 actual WebSocket recipient signals; fail closed on any leak or unstable realtime',()=>{
  it('A-Q: schema, publication, real JWT/RLS, engine/API events, payload, isolation and 10 stable runs',async()=>{
    const env={...parse(readFileSync('../.env')),...process.env};const pool=new pg.Pool({connectionString:env.DATABASE_URL,max:8});
    const q=(text:string,values:unknown[]=[])=>pool.query(text,values);
    const wsClients:SupabaseClient[]=[];const accounts:Record<string,Account>={};const channels:RealtimeChannel[]=[];const children:ChildProcess[]=[];
    const fixtures:string[]=[];const forbidden:unknown[]=[];const latency:Record<string,number[]>={admin:[],driver:[],customer:[]};
    const anonCallbacks={total:0,errors401:0,withData:0};const receiptTimes=new Map<string,number>();let app:INestApplication|undefined;let api='';let fatal:Error|undefined;let oldTableMessages=0;let stable=0;
    const keys=['id','target_user_id','source_table','source_id','event','created_at'].sort();
    const logger={log:()=>{},warn:()=>{},error:()=>{},debug:()=>{},verbose:()=>{}};
    const until=async(check:()=>boolean|Promise<boolean>,timeout=15000)=>{const end=performance.now()+timeout;while(performance.now()<end){if(fatal)throw fatal;if(await check())return;await delay(20);}throw Error('REALTIME_UNSTABLE: WebSocket observation timed out; stop without skipping');};
    const request=(who:string,path:string,method='GET',body?:unknown)=>fetch(`${api}${path}`,{method,headers:{Authorization:`Bearer ${accounts[who].token}`,...(body?{'Content-Type':'application/json','Idempotency-Key':randomUUID()}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const received=(who:string,source:string,event:string)=>accounts[who].signals.filter(s=>s.source_id===source&&s.event===event);
    async function subscribe(account:Account){
      await account.client.realtime.setAuth(account.token||undefined);
      const channel=account.client.channel(`signals-${randomUUID()}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'realtime_signals'},payload=>{
        try{const row=payload.new as Signal;
          if(JSON.stringify(Object.keys(row).sort())!==JSON.stringify(keys)||row.target_user_id!==account.id){forbidden.push(Object.keys(row));throw Error('SECURITY_LEAK: unexpected fields or foreign recipient; stop immediately');}
          toRealtimeSignal(row);receiptTimes.set(`${account.id}:${row.id}`,performance.now());account.signals.push(row);
        }catch(e){fatal=e instanceof Error?e:Error('Invalid realtime signal');}
      });channels.push(channel);account.channels.push(channel);
      await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('REALTIME_UNSTABLE: channel did not subscribe')),15000);channel.subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(timer);resolve();}else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){clearTimeout(timer);reject(Error(`REALTIME_UNSTABLE: ${status}`));}});});
    }
    async function fixture(owner:string,driver:string){const id=randomUUID(),shipment=randomUUID(),device=randomUUID(),vehicle=randomUUID(),boot=randomUUID();const start=new Date(Date.now()-240000).toISOString();
      await q('insert into public.vehicles(id,plate) values($1,$2)',[vehicle,`RT38-${vehicle}`]);await q('insert into public.devices(id,device_code,vehicle_id) values($1,$2,$3)',[device,`RT38-${device}`,vehicle]);
      await q("insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,'rt38',-22,-18,'in_transit')",[shipment,accounts[owner].id]);
      await q("insert into public.trips(id,shipment_id,vehicle_id,device_id,driver_id,status,departed_at) values($1,$2,$3,$4,$5,'in_transit',$6)",[id,shipment,vehicle,device,accounts[driver].id,start]);fixtures.push(id);
      await q("insert into public.temperature_config_versions(device_id,trip_id,config_version_no,target_min,target_max,status,issued_at,issued_by) values($1,$2,1,-22,-18,'approved',$3,$4)",[device,id,start,accounts.admin.id]);
      await q(`insert into public.telemetry_readings(message_id,device_id,trip_id,boot_id,sequence_no,monotonic_ms,measured_at_device,time_source,time_quality,received_at,is_backfill,temperature_c,sensor_status)
        select gen_random_uuid(),$1,$2,$3,n+1,n*15000,$4::timestamptz+n*interval '15 seconds','ntp','good',clock_timestamp(),false,-17,'{"temp":"ok","door":"ok"}'::jsonb from generate_series(0,8) n`,[device,id,boot,start]);return id;}
    async function scan(){const svc=parse(readFileSync('secrets/services/svc-publisher.env'));const child=spawn(process.execPath,[resolve('.test-dist/apps/worker/src/main.js')],{env:{...env,...svc,MQTT_URL:'mqtts://127.0.0.1:8883',MQTT_CA_FILE:resolve('infra/mosquitto/certs/ca.crt')},stdio:['ignore','pipe','pipe']});children.push(child);let ready=false;let tail='';
      child.stdout!.on('data',b=>{tail+=String(b);const lines=tail.split('\n');tail=lines.pop()!;for(const line of lines){try{const r=JSON.parse(line);if(r.event==='alert_engine_tick')ready=true;if(r.event==='alert_engine_tick_failed')fatal=Error('Real alert engine failed');}catch{/* no raw output */}}});
      try{await until(()=>ready||child.exitCode!==null);expect(ready).toBe(true);}finally{if(child.exitCode===null&&child.signalCode===null)await new Promise<void>(r=>{child.once('exit',()=>r());child.kill();});}}
    try{
      const status=JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),'status','--workdir','..','--output','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
      const auth=createClient(status.API_URL,status.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
      expect((await q("select column_name from information_schema.columns where table_schema='public' and table_name='realtime_signals' order by ordinal_position")).rows.map(r=>r.column_name)).toEqual(['id','target_user_id','source_table','source_id','event','created_at']);
      expect((await q("select schemaname,tablename from pg_publication_tables where pubname='supabase_realtime'")).rows).toEqual([{schemaname:'public',tablename:'realtime_signals'}]);
      for(const role of ['anon','authenticated'])for(const operation of ['INSERT','UPDATE','DELETE'])expect((await q("select has_table_privilege($1,'public.realtime_signals',$2) allowed",[role,operation])).rows[0].allowed).toBe(false);expect((await q("select relrowsecurity from pg_class where oid='public.realtime_signals'::regclass")).rows[0].relrowsecurity).toBe(true);
      expect((await q("select pubinsert,pubupdate,pubdelete,pubtruncate from pg_publication where pubname='supabase_realtime'")).rows[0]).toEqual({pubinsert:true,pubupdate:true,pubdelete:false,pubtruncate:false});
      const beforeDeletes=(await q("select coalesce(sum(n_tup_del),0)::int n from pg_stat_user_tables where relname in ('alerts','notifications','realtime_signals')")).rows[0].n;
      const definitions=[['admin','admin','active'],['driver','driver','active'],['customer','customer','active'],['otherDriver','driver','active'],['otherCustomer','customer','active'],...['admin','driver','customer'].flatMap(role=>['pending','suspended'].map(state=>[`${role}-${state}`,role,state]))];
      for(const[name,role,state]of definitions){const email=`rt38-${randomUUID()}@example.test`,password=`Test-${randomUUID()}!`;const user=await auth.auth.admin.createUser({email,password,email_confirm:true});if(!user.data.user)throw Error('Auth account fixture failed');const id=user.data.user.id;
        await q('insert into public.profiles(id,email) values($1,$2)',[id,email]);await q('insert into public.account_access(user_id,role_id,status) select $1,id,$3 from public.roles where code=$2',[id,role,state]);
        const client=createClient(status.API_URL,status.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});wsClients.push(client);const login=await client.auth.signInWithPassword({email,password});if(!login.data.session)throw Error('Real JWT login failed');accounts[name]={id,token:login.data.session.access_token,role,client,signals:[],channels:[]};
        await subscribe(accounts[name]);
      }
      const anon=createClient(status.API_URL,status.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});wsClients.push(anon);const anonymousChannel=anon.channel(`anon-${randomUUID()}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'realtime_signals'},payload=>{anonCallbacks.total++;const newKeys=Object.keys(typeof payload.new==='object'&&payload.new!==null?payload.new:{}).sort();const errors:unknown=payload.errors;const errorList=Array.isArray(errors)?errors:errors===undefined||errors===null?[]:[errors];if(errorList.some(error=>{const code=typeof error==='string'?error:typeof error==='object'&&error!==null&&'code'in error?String(error.code):'';return /(?:^|[^A-Za-z0-9])401(?:$|[^A-Za-z0-9])/.test(code);}))anonCallbacks.errors401++;if(newKeys.length>0){anonCallbacks.withData++;fatal=Error(`SECURITY_LEAK: anonymous signal keys=${JSON.stringify(newKeys)}`);}});channels.push(anonymousChannel);await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('REALTIME_UNSTABLE: anon subscription timeout')),15000);anonymousChannel.subscribe(state=>{if(state==='SUBSCRIBED'||state==='CHANNEL_ERROR'){clearTimeout(timer);resolve();}});});const anonymousRead=await anon.from('realtime_signals').select('*');expect(anonymousRead.error!==null||anonymousRead.data?.length===0).toBe(true);
      Logger.overrideLogger(logger);app=await NestFactory.create(RealtimeTestModule,{logger});configureApi(app);await app.listen(0,'127.0.0.1');api=`${await app.getUrl()}/api/v1`;
      // Negative subscriptions are separate: rejection of a removed table must
      // not disable the valid signal subscription. No table is re-published.
      for(const table of ['alerts','notifications']){const channel=accounts.admin.client.channel(`removed-${table}-${randomUUID()}`).on('postgres_changes',{event:'*',schema:'public',table},()=>{oldTableMessages++;fatal=Error('SECURITY_LEAK: business table delivered over WebSocket');});channels.push(channel);channel.subscribe();}
      for(let run=0;run<10;run++){
        const x=await fixture('customer','driver'),y=await fixture('otherCustomer','otherDriver');const start=performance.now();await scan();
        const alerts=(await q('select id,trip_id,version from public.alerts where trip_id=any($1::uuid[])',[ [x,y] ])).rows;expect(alerts).toHaveLength(2);const a=alerts.find(a=>a.trip_id===x)!,b=alerts.find(a=>a.trip_id===y)!;
        await until(()=>['admin','driver','customer'].every(who=>received(who,a.id,'INSERT').length===1)&&received('admin',b.id,'INSERT').length===1);
        for(const who of ['admin','driver','customer']){const elapsed=receiptTimes.get(`${accounts[who].id}:${received(who,a.id,'INSERT')[0].id}`)!-start;latency[who].push(elapsed);expect(elapsed).toBeLessThan(5000);expect(received(who,a.id,'INSERT')).toHaveLength(1);const response=await request(who,`/alerts/${a.id}`);expect(response.status).toBe(200);expect((await response.json() as {id:string}).id).toBe(a.id);}
        expect(received('driver',b.id,'INSERT')).toEqual([]);expect(received('customer',b.id,'INSERT')).toEqual([]);
        expect((await request('driver',`/alerts/${b.id}`)).status).toBe(404);expect((await request('customer',`/alerts/${b.id}`)).status).toBe(404);
        for(const action of ['acknowledge','resolve']){const current=(await q('select version from public.alerts where id=$1',[a.id])).rows[0].version;const count=received('admin',a.id,'UPDATE').length;const response=await request(action==='acknowledge'?'driver':'admin',`/alerts/${a.id}/${action}`,'POST',{version:current,...(action==='resolve'?{resolution_note:'Realtime synthetic review'}:{})});expect(response.status).toBe(200);await until(()=>['admin','driver','customer'].every(who=>received(who,a.id,'UPDATE').length===count+1));}
        const expected=(await q('select target_user_id,event,count(*)::int n from public.realtime_signals where source_id=$1 group by target_user_id,event',[a.id])).rows;
        const permitted=(await q(`select a.user_id from public.account_access a join public.roles r on r.id=a.role_id where a.status='active' and (r.code='admin' or a.user_id=any($1::uuid[]))`,[[accounts.driver.id,accounts.customer.id]])).rows.map(r=>r.user_id);
        expect(expected).toHaveLength(permitted.length*2);for(const r of expected){expect(permitted).toContain(r.target_user_id);expect(r.n).toBe(r.event==='INSERT'?1:2);}
        await q("update public.trips set status='completed',completed_at=clock_timestamp() where id=any($1::uuid[])",[[x,y]]);stable++;
      }
      // There is no notification-producing API/job in the current source. These
      // notification inserts are controlled fixtures; delivery and API reads are real.
      for(const[name,account]of Object.entries(accounts)){const id=randomUUID();await q("insert into public.notifications(id,user_id,type,title,body,payload) values($1,$2,'rt38','Signal test','Synthetic notification','{}')",[id,account.id]);
        if(name.includes('-')){const own=await account.client.from('realtime_signals').select('*');expect(own.error).toBeNull();expect(own.data).toEqual([]);}else{await until(()=>received(name,id,'INSERT').length===1);for(const other of Object.keys(accounts).filter(n=>n!==name))expect(received(other,id,'INSERT')).toEqual([]);const response=await request(name,'/notifications');expect(response.status).toBe(200);expect(JSON.stringify(await response.json())).toContain(id);}
      }
      const customer=accounts.customer;const count=customer.signals.length;await q("update public.account_access set status='suspended' where user_id=$1",[customer.id]);const suspendedNotification=randomUUID();await q("insert into public.notifications(id,user_id,type,title,body) values($1,$2,'rt38','Suspended','Synthetic')",[suspendedNotification,customer.id]);
      await delay(1500);if(fatal)throw fatal;expect(customer.signals).toHaveLength(count);expect((await customer.client.from('realtime_signals').select('*')).data).toEqual([]);
      for(const[name,account]of Object.entries(accounts))if(name.includes('-'))expect(account.signals).toEqual([]);
      if(anonCallbacks.errors401===0)throw Error('REJECTION_NOT_OBSERVED');expect(oldTableMessages).toBe(0);expect(forbidden).toEqual([]);expect(stable).toBe(10);
      for(const account of Object.values(accounts)){const ids=account.signals.map(s=>s.id);expect(new Set(ids).size).toBe(ids.length);expect((await q('select id from public.realtime_signals where id=any($1::bigint[])',[ids])).rowCount).toBe(ids.length);}
      await q('select pg_stat_clear_snapshot()');expect((await q("select coalesce(sum(n_tup_del),0)::int n from pg_stat_user_tables where relname in ('alerts','notifications','realtime_signals')")).rows[0].n).toBe(beforeDeletes);
      const migrations=readdirSync('../supabase/migrations').filter(n=>n.endsWith('.sql')).sort();expect(migrations).toHaveLength(18);for(const name of migrations.slice(0,17))expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${name}`)).digest('hex')).toBe(createHash('sha256').update(execFileSync('git',['show',`HEAD:supabase/migrations/${name}`])).digest('hex'));
      writeFileSync('.step38-websocket-results.log',JSON.stringify({stable,payloadKeys:keys,latencyMs:latency,businessTableMessages:oldTableMessages,deleteCount:beforeDeletes},null,2));console.log('A-Q passed; stable=10/10; payload keys='+keys.join(',')+'; latencyMs='+JSON.stringify(latency));
    }finally{for(const channel of channels)await channel.unsubscribe();for(const client of wsClients)await client.realtime.disconnect();for(const child of children)if(child.exitCode===null&&child.signalCode===null)child.kill();await app?.close();Logger.overrideLogger(new Logger());await pool.end();writeFileSync('.step38-anon-assertion-counts.log',JSON.stringify(anonCallbacks,null,2)+'\n');console.log('anon callbacks='+JSON.stringify(anonCallbacks));}
    if(anonCallbacks.withData>0)throw fatal??Error('SECURITY_LEAK: anonymous data');
  });
});
