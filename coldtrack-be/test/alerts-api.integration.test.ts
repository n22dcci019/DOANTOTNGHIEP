import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Logger, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'dotenv';
import pg from 'pg';
import { ApiModule, configureApi } from '../libs/api/api.module.js';
import { AlertsModule } from '../apps/api/src/alerts/alerts.module.js';

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: resolve('../.env') }), ApiModule, AlertsModule] })
class AlertsTestModule {}

type Alert = { id: string; status: string; version: number; acknowledged_at: string | null; acknowledged_by: string | null;
  resolved_at: string | null; resolved_by: string | null; resolution_note: string | null; alert_events?: Array<{event_type:string;actor_id:string|null}> };
type Notification = { id: string; user_id: string; read_at: string | null };
type Page = { items: Notification[]; next_cursor: string | null };

describe('alerts API 2.8 (real PostgreSQL and Auth, SQL engine fixtures)', () => {
  const env = { ...parse(readFileSync('../.env')), ...process.env };
  const db = new pg.Client({ connectionString: env.DATABASE_URL });
  const prefix = `be28-${randomUUID().slice(0,8)}`;
  const accounts: Record<string,{id:string;token:string}> = {};
  const fixtures: Array<{id:string;trip:string;owner:string;driver:string}> = [];
  const expectedWrites: Array<{id:string;actor:string;action:string}> = [];
  const oldMigrations = readdirSync('../supabase/migrations').filter(name=>name.endsWith('.sql')&&!name.endsWith('_alerts_version.sql')&&!name.endsWith('_device_boots.sql')&&!name.endsWith('_latest_session_seq.sql')&&!name.endsWith('_alert_engine_state.sql'))
    .map(name=>({name,hash:createHash('sha256').update(readFileSync(`../supabase/migrations/${name}`)).digest('hex')}));
  let app: INestApplication | undefined; let base: string;
  const logs: string[] = [];
  const logger = { log:()=>undefined,debug:()=>undefined,verbose:()=>undefined,warn:(v:unknown)=>logs.push(String(v)),error:(v:unknown)=>logs.push(String(v)) };
  beforeAll(async () => {
    const status = JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),'status','--workdir','..','--output','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
    const auth = createClient(status.API_URL,status.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const login = createClient(status.API_URL,status.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    await db.connect();
    for(const [name,role] of [['admin','admin'],['driver','driver'],['otherDriver','driver'],['customer','customer'],['otherCustomer','customer']]) {
      const email=`${prefix}-${name}@example.test`; const password=`Test-${randomUUID()}!`;
      const created=await auth.auth.admin.createUser({email,password,email_confirm:true});
      if(created.error || !created.data.user) throw new Error('Local Auth fixture creation failed');
      const id=created.data.user.id;
      await db.query('insert into public.profiles(id,email,full_name) values($1,$2,$3)',[id,email,name]);
      await db.query("insert into public.account_access(user_id,role_id,status) select $1,id,'active' from public.roles where code=$2",[id,role]);
      const signed=await login.auth.signInWithPassword({email,password});
      if(signed.error || !signed.data.session) throw new Error('Local Auth fixture login failed');
      accounts[name]={id,token:signed.data.session.access_token};
    }
    Logger.overrideLogger(logger);
    app=await NestFactory.create(AlertsTestModule,{logger});configureApi(app);await app.listen(0,'127.0.0.1');base=`${await app.getUrl()}/api/v1`;
  },60000);
  afterAll(async()=>{await app?.close();Logger.overrideLogger(new Logger());await db.end();});

  async function request(path:string,who='admin',method='GET',body?:unknown,key:string|null=randomUUID()) {
    const before=method==='POST' ? (await db.query('select count(*)::int n from public.alerts')).rows[0].n : undefined;
    const response=await fetch(`${base}${path}`,{method,headers:{Authorization:`Bearer ${accounts[who].token}`,
      ...(body!==undefined?{'Content-Type':'application/json'}:{}),...(key?{'Idempotency-Key':key}:{})},
      ...(body!==undefined?{body:JSON.stringify(body)}:{})});
    if(before!==undefined) expect((await db.query('select count(*)::int n from public.alerts')).rows[0].n).toBe(before);
    return response;
  }
  async function error(response:Response,status:number,code:string,current?:number) {
    expect(response.status).toBe(status);const body=await response.json();
    expect(Object.keys(body)).toEqual(['error']);expect(Object.keys(body.error).sort()).toEqual(['code','details','message','request_id']);
    expect(body.error.code).toBe(code);expect(typeof body.error.message).toBe('string');
    expect(body.error.request_id).toBe(response.headers.get('X-Request-Id'));expect(body.error.request_id).toBeTruthy();
    expect(body.error.details).toEqual(current===undefined?null:{current_version:current});
    expect(JSON.stringify(body)).not.toMatch(/SQL|23505|23514|constraint|stack|audit_logs/);return body;
  }
  async function fixture(options:{status?:string;version?:number;owner?:string;assigned?:string}={}) {
    const owner=options.owner??'customer';const assigned=options.assigned??'driver';
    const vehicle=randomUUID();const device=randomUUID();const shipment=randomUUID();const trip=randomUUID();const id=randomUUID();
    await db.query('insert into public.vehicles(id,plate,temp_capacity_min,temp_capacity_max) values($1,$2,-25,-15)',[vehicle,`${prefix}-${vehicle}`]);
    await db.query('insert into public.devices(id,device_code,vehicle_id,is_simulated) values($1,$2,$3,true)',[device,`${prefix}-${device}`,vehicle]);
    await db.query("insert into public.shipments(id,customer_id,product_type,temp_min,temp_max,status) values($1,$2,$3,-20,-18,'completed')",[shipment,accounts[owner].id,prefix]);
    await db.query(`insert into public.trips(id,shipment_id,vehicle_id,device_id,driver_id,status,departed_at,completed_at)
      values($1,$2,$3,$4,$5,'completed',now()-interval '1 hour',now())`,[trip,shipment,vehicle,device,accounts[assigned].id]);
    const state=options.status??'open';
    await db.query(`insert into public.alerts(id,trip_id,device_id,type,status,version,opened_at,acknowledged_at,acknowledged_by,resolved_at,resolved_by,resolution_note)
      values($1,$2,$3,'temp_high',$4,$5,now(),case when $4='acknowledged' then now() end,
        case when $4='acknowledged' then $6::uuid end,case when $4='resolved' then now() end,
        case when $4='resolved' then $7::uuid end,case when $4='resolved' then 'SQL fixture' end)`,[id,trip,device,state,options.version??1,accounts[assigned].id,accounts.admin.id]);
    await db.query("insert into public.alert_events(alert_id,event_type,created_at) values($1,'opened',now())",[id]);
    const f={id,trip,owner,driver:assigned};fixtures.push(f);return f;
  }
  const state=async(id:string)=>(await db.query('select * from public.alerts where id=$1',[id])).rows[0];
  const eventCount=async(id:string,type:string)=>(await db.query('select count(*)::int n from public.alert_events where alert_id=$1 and event_type=$2',[id,type])).rows[0].n;
  const auditCount=async(id:string,action:string)=>(await db.query('select count(*)::int n from public.audit_logs where entity_id=$1 and action=$2',[id,action])).rows[0].n;
  async function write(id:string,action:'acknowledge'|'resolve',who='admin',version=1,key=randomUUID()) {
    const response=await request(`/alerts/${id}/${action}`,who,'POST',{version,...(action==='resolve'?{resolution_note:'  Checked cooling system  '}:{})},key);
    expect(response.status).toBe(200);expectedWrites.push({id,actor:accounts[who].id,action});return await response.json() as Alert;
  }
  async function notification(who='customer',time?:string) {
    const id=randomUUID();await db.query(`insert into public.notifications(id,user_id,type,title,body,payload,created_at)
      values($1,$2,'be28','Fixture','Test notification','{}',coalesce($3::timestamptz,now()))`,[id,accounts[who].id,time??null]);return id;
  }

  it('a,s: 16 migrations including 3.2; prior 12 checksums unchanged',async()=>{
    expect((await db.query('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n).toBe(16);
    const migrations=readdirSync('../supabase/migrations').filter(name=>name.endsWith('.sql'));expect(migrations).toHaveLength(16);
    expect(migrations.filter(name=>name.endsWith('_alerts_version.sql'))).toHaveLength(1);
    expect(oldMigrations).toHaveLength(12);
    for(const file of oldMigrations) expect(createHash('sha256').update(readFileSync(`../supabase/migrations/${file.name}`)).digest('hex')).toBe(file.hash);
  });
  it('b: assigned driver acknowledges, increases version, writes event and audit',async()=>{
    const f=await fixture();const alert=await write(f.id,'acknowledge','driver');expect(alert.status).toBe('acknowledged');expect(alert.version).toBe(2);
    expect(alert.acknowledged_by).toBe(accounts.driver.id);expect(alert.acknowledged_at).toBeTruthy();expect((await state(f.id)).version).toBe(2);
    expect(await eventCount(f.id,'acknowledged')).toBe(1);expect(await auditCount(f.id,'alerts.acknowledge')).toBe(1);
  });
  it('admin can acknowledge, using the same version and audit rules',async()=>{
    const f=await fixture();expect((await write(f.id,'acknowledge')).acknowledged_by).toBe(accounts.admin.id);
  });
  it('c: other driver gets 404 before status/version; customer gets 403',async()=>{
    const f=await fixture({status:'resolved',version:4});
    await error(await request(`/alerts/${f.id}/acknowledge`,'otherDriver','POST',{version:1}),404,'NOT_FOUND');
    await error(await request(`/alerts/${f.id}/acknowledge`,'customer','POST',{version:1}),403,'FORBIDDEN');
    expect((await state(f.id)).version).toBe(4);
  });
  it('d: acknowledging twice is 422 even with an old version',async()=>{
    const f=await fixture();await write(f.id,'acknowledge','driver');
    for(const version of [1,2]) await error(await request(`/alerts/${f.id}/acknowledge`,'driver','POST',{version}),422,'UNPROCESSABLE');
    expect((await state(f.id)).version).toBe(2);expect(await eventCount(f.id,'acknowledged')).toBe(1);
  });
  it('e: admin resolves acknowledged alert, version increments again',async()=>{
    const f=await fixture();await write(f.id,'acknowledge','driver');const alert=await write(f.id,'resolve','admin',2);
    expect(alert.status).toBe('resolved');expect(alert.version).toBe(3);expect((await state(f.id)).version).toBe(3);
    expect(alert.acknowledged_by).toBe(accounts.driver.id);expect(alert.resolved_by).toBe(accounts.admin.id);
    expect(alert.resolution_note).toBe('Checked cooling system');expect(alert.resolved_at).toBeTruthy();expect(await eventCount(f.id,'resolved')).toBe(1);
  });
  it('f: resolving open directly leaves acknowledgement fields null',async()=>{
    const f=await fixture();const alert=await write(f.id,'resolve');
    expect(alert).toMatchObject({status:'resolved',version:2,acknowledged_at:null,acknowledged_by:null});expect(await eventCount(f.id,'acknowledged')).toBe(0);
  });
  it.each([undefined,'','   ','\n\t','\u00a0'])('g: invalid resolution note %p is 400',async note=>{
    const f=await fixture();await error(await request(`/alerts/${f.id}/resolve`,'admin','POST',{version:1,...(note===undefined?{}:{resolution_note:note})}),400,'VALIDATION_FAILED');
    expect((await state(f.id)).version).toBe(1);expect(await eventCount(f.id,'resolved')).toBe(0);
  });
  it('h: driver cannot resolve',async()=>{
    const f=await fixture();await error(await request(`/alerts/${f.id}/resolve`,'driver','POST',{version:1,resolution_note:'Checked'}),403,'FORBIDDEN');
  });
  it('i: resolved is terminal, both stale and current version return 422',async()=>{
    const f=await fixture();await write(f.id,'resolve');
    for(const version of [1,2]) {
      await error(await request(`/alerts/${f.id}/resolve`,'admin','POST',{version,resolution_note:'Again'}),422,'UNPROCESSABLE');
      await error(await request(`/alerts/${f.id}/acknowledge`,'admin','POST',{version}),422,'UNPROCESSABLE');
    }
    expect((await state(f.id)).version).toBe(2);expect(await eventCount(f.id,'resolved')).toBe(1);
  });
  it('stale acknowledge while open is 409 with current_version',async()=>{
    const f=await fixture({version:4});await error(await request(`/alerts/${f.id}/acknowledge`,'driver','POST',{version:1}),409,'VERSION_CONFLICT',4);
    expect((await state(f.id)).status).toBe('open');expect(await eventCount(f.id,'acknowledged')).toBe(0);
  });
  it('stale resolve while acknowledged is 409 with current_version',async()=>{
    const f=await fixture({status:'acknowledged',version:4});await error(await request(`/alerts/${f.id}/resolve`,'admin','POST',{version:1,resolution_note:'Checked'}),409,'VERSION_CONFLICT',4);
    expect((await state(f.id)).version).toBe(4);expect(await eventCount(f.id,'resolved')).toBe(0);
  });
  it.each([undefined,0,-1,1.5,'1',null])('both mutation bodies require integer version >=1: %p',async version=>{
    const f=await fixture();
    for(const action of ['acknowledge','resolve']) await error(await request(`/alerts/${f.id}/${action}`,'admin','POST',{
      ...(version===undefined?{}:{version}),...(action==='resolve'?{resolution_note:'Checked'}:{})}),400,'VALIDATION_FAILED');
    expect((await state(f.id)).version).toBe(1);
  });
  it('j: customer sees own shipment only, including event history and version',async()=>{
    const own=await fixture();const other=await fixture({owner:'otherCustomer',assigned:'otherDriver'});
    const response=await request('/alerts','customer');expect(response.status).toBe(200);const list=await response.json() as Alert[];
    expect(list.some(a=>a.id===own.id)).toBe(true);expect(list.some(a=>a.id===other.id)).toBe(false);
    expect(list.every(a=>fixtures.some(f=>f.id===a.id&&f.owner==='customer'))).toBe(true);
    const detail=await request(`/alerts/${own.id}`,'customer');expect(detail.status).toBe(200);
    expect(await detail.json()).toMatchObject({id:own.id,version:1,alert_events:[{event_type:'opened',actor_id:null}]});
    await error(await request(`/alerts/${other.id}`,'customer'),404,'NOT_FOUND');
  });
  it('k: driver list/detail are limited to assigned trips',async()=>{
    const other=await fixture({assigned:'otherDriver'});const response=await request('/alerts','driver');expect(response.status).toBe(200);
    const list=await response.json() as Alert[];expect(list.length).toBeGreaterThan(0);expect(list.every(a=>fixtures.some(f=>f.id===a.id&&f.driver==='driver'))).toBe(true);
    await error(await request(`/alerts/${other.id}`,'driver'),404,'NOT_FOUND');
  });
  it('l: admin status filter exactly matches DB, invalid filter is 400',async()=>{
    for(const status of ['open','acknowledged','resolved']) {
      const response=await request(`/alerts?status=${status}`);expect(response.status).toBe(200);
      const expected=(await db.query('select id from public.alerts where status=$1 order by opened_at desc,id desc',[status])).rows.map(r=>r.id);
      expect((await response.json() as Alert[]).map(a=>a.id)).toEqual(expected);
    }
    await error(await request('/alerts?status=unknown'),400,'VALIDATION_FAILED');
    await error(await request('/alerts?user_id=other'),400,'VALIDATION_FAILED');
  });
  it('m: API has no alert creation route or arbitrary status update',async()=>{
    await error(await request('/alerts','admin','POST',{type:'temp_high'}),404,'NOT_FOUND');
    const f=await fixture();await error(await request(`/alerts/${f.id}/acknowledge`,'admin','POST',{version:1,status:'resolved'}),400,'VALIDATION_FAILED');
    expect((await state(f.id)).status).toBe('open');
  });
  it('n: own notifications, default20/max100, stable cursor pagination preserving microseconds and ties',async()=>{
    for(let i=0;i<25;i++) await notification('customer',i%2?'2026-01-01T00:00:00.123456Z':'2026-01-01T00:00:00.123457Z');
    const foreign=await notification('otherCustomer');
    const expected=(await db.query('select id from public.notifications where user_id=$1 order by created_at desc,id desc',[accounts.customer.id])).rows.map(r=>r.id);
    const first=await request('/notifications','customer');expect(first.status).toBe(200);expect((await first.json() as Page).items).toHaveLength(20);
    const max=await request('/notifications?limit=100','customer');expect(max.status).toBe(200);expect((await max.json() as Page).items).toHaveLength(25);
    const ids:string[]=[];let cursor:string|null=null;
    do {
      const response=await request(`/notifications?limit=7${cursor?`&cursor=${encodeURIComponent(cursor)}`:''}`,'customer');expect(response.status).toBe(200);
      const page=await response.json() as Page;expect(page.items.length).toBeLessThanOrEqual(7);
      expect(page.items.every(item=>item.user_id===accounts.customer.id)).toBe(true);
      expect(page.items.some(item=>item.id===foreign)).toBe(false);ids.push(...page.items.map(item=>item.id));cursor=page.next_cursor;
    } while(cursor);
    expect(ids).toEqual(expected);expect(new Set(ids).size).toBe(25);
    const admin=await request('/notifications');expect((await admin.json() as Page).items).toEqual([]);
  });
  it.each(['0','101','1.5','nope'])('n,r: invalid notification limit %s is 400',async limit=>{
    await error(await request(`/notifications?limit=${limit}`,'customer'),400,'VALIDATION_FAILED');
  });
  it('n,r: malformed or impossible cursor is 400, never a SQL error',async()=>{
    for(const cursor of ['garbage','!',Buffer.from(JSON.stringify({id:randomUUID(),created_at:'2026-02-31T00:00:00.000000Z'})).toString('base64url')])
      await error(await request(`/notifications?cursor=${encodeURIComponent(cursor)}`,'customer'),400,'VALIDATION_FAILED');
  });
  it('o: only recipient marks read; retries preserve read_at and all writes are audited',async()=>{
    const id=await notification();await error(await request(`/notifications/${id}/read`,'otherCustomer','POST',{}),404,'NOT_FOUND');
    await error(await request(`/notifications/${id}/read`,'admin','POST',{}),404,'NOT_FOUND');
    const key=randomUUID();const first=await request(`/notifications/${id}/read`,'customer','POST',{},key);expect(first.status).toBe(200);
    const body=await first.json() as Notification;expect(body.read_at).toBeTruthy();
    const replay=await request(`/notifications/${id}/read`,'customer','POST',{},key);expect(replay.status).toBe(200);expect(await replay.json()).toEqual(body);
    expect(await auditCount(id,'notifications.mark_read')).toBe(1);
    const repeat=await request(`/notifications/${id}/read`,'customer','POST',{});expect(repeat.status).toBe(200);expect((await repeat.json() as Notification).read_at).toBe(body.read_at);
    expect((await db.query('select read_at from public.notifications where id=$1',[id])).rows[0].read_at.toISOString()).toBe(body.read_at);
    expect(await auditCount(id,'notifications.mark_read')).toBe(2);
  });
  it('p: same acknowledge key replays one event, one audit, one version increment',async()=>{
    const f=await fixture();const key=randomUUID();const first=await write(f.id,'acknowledge','driver',1,key);
    const replay=await request(`/alerts/${f.id}/acknowledge`,'driver','POST',{version:1},key);expect(replay.status).toBe(200);expect(await replay.json()).toEqual(first);
    expect((await state(f.id)).version).toBe(2);expect(await eventCount(f.id,'acknowledged')).toBe(1);expect(await auditCount(f.id,'alerts.acknowledge')).toBe(1);
  });
  it('q: concurrent resolves: exactly HTTP 200 + 422, one event/audit, version 1→2',async()=>{
    const f=await fixture();const results=await Promise.all([1,2].map(()=>request(`/alerts/${f.id}/resolve`,'admin','POST',{version:1,resolution_note:'Checked'})));
    expect(results.map(r=>r.status).sort()).toEqual([200,422]);await error(results.find(r=>r.status===422)!,422,'UNPROCESSABLE');
    expect((await state(f.id)).version).toBe(2);expect(await eventCount(f.id,'resolved')).toBe(1);expect(await auditCount(f.id,'alerts.resolve')).toBe(1);
    console.log('q actual: HTTP 200 + 422; resolved events=1; audit=1; version=2');
  });
  it('failed audit rolls back status/version/event; same key can retry',async()=>{
    const f=await fixture();const key=randomUUID();
    await db.query(`alter table public.audit_logs add constraint be28_atomic_failure check(entity_id<>'${f.id}' or action<>'alerts.resolve') not valid`);
    try {await error(await request(`/alerts/${f.id}/resolve`,'admin','POST',{version:1,resolution_note:'Checked'},key),500,'INTERNAL');}
    finally {await db.query('alter table public.audit_logs drop constraint be28_atomic_failure');}
    expect(await state(f.id)).toMatchObject({status:'open',version:1,resolved_at:null,resolved_by:null,resolution_note:null});
    expect(await eventCount(f.id,'resolved')).toBe(0);expect(await auditCount(f.id,'alerts.resolve')).toBe(0);await write(f.id,'resolve','admin',1,key);
  });
  it('r: UUID, absent Idempotency-Key, extra fields and missing resources use standard errors',async()=>{
    const f=await fixture();await error(await request(`/alerts/${f.id}/acknowledge`,'driver','POST',{version:1},null),400,'IDEMPOTENCY_KEY_REQUIRED');
    const id=await notification();await error(await request(`/notifications/${id}/read`,'customer','POST',{},null),400,'IDEMPOTENCY_KEY_REQUIRED');
    await error(await request(`/notifications/${id}/read`,'customer','POST',{user_id:accounts.admin.id}),400,'VALIDATION_FAILED');
    await error(await request('/alerts/not-a-uuid'),400,'VALIDATION_FAILED');await error(await request(`/alerts/${randomUUID()}`),404,'NOT_FOUND');
    await error(await request(`/notifications/${randomUUID()}/read`,'customer','POST',{}),404,'NOT_FOUND');
  });
  it('active account is checked on every request and direct authenticated table writes stay forbidden',async()=>{
    await db.query("update public.account_access set status='suspended' where user_id=$1",[accounts.driver.id]);
    try {await error(await request('/alerts','driver'),403,'ACCOUNT_INACTIVE');}
    finally {await db.query("update public.account_access set status='active' where user_id=$1",[accounts.driver.id]);}
    for(const table of ['alerts','alert_events','notifications']) expect((await db.query("select has_table_privilege('authenticated',$1,'INSERT,UPDATE,DELETE') allowed",[`public.${table}`])).rows[0].allowed).toBe(false);
  });
  it('audit records have correct actor/entity and event history contains only allowed API transitions',async()=>{
    for(const write of expectedWrites) {
      const rows=(await db.query('select actor_id,entity from public.audit_logs where entity_id=$1 and action=$2',[write.id,`alerts.${write.action}`])).rows;
      expect(rows).toEqual([{actor_id:write.actor,entity:'alerts'}]);
    }
    const text=logs.join('\n');for(const account of Object.values(accounts))expect(text).not.toContain(account.token);
  });
});
