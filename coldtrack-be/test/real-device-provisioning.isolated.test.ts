import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { mkdtempSync, readFileSync, existsSync, renameSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import pg from 'pg';
import { parse } from 'dotenv';
import { provisionDeviceCredential, parseRealProvisionArgs } from '../scripts/device-provisioning.js';
import { secretPath, syncBroker, createSecret, services } from '../scripts/mqtt-local.js';
import { hashMosquittoCredential, matchesMosquittoHash } from '../libs/credentials/mosquitto-hash.js';

// Explicit test endpoint only. Never fall back to DATABASE_URL or ../.env.
const address = new URL(process.env.PROVISION_TEST_DATABASE_URL ?? 'postgresql://postgres@127.0.0.1:1/coldtrack_provision_test');
if (!['postgres:', 'postgresql:'].includes(address.protocol) || address.hostname !== '127.0.0.1'
    || !address.port || address.port === '54322' || address.pathname !== '/coldtrack_provision_test' || address.search || address.hash) {
  throw new Error('Requires a separate coldtrack_provision_test database on a non-production loopback port');
}
const db = new pg.Client({ connectionString: address.href });
let connected = false;
let directory: string;
const credential = () => readFileSync(secretPath('ESP32-TEST', directory), 'utf8');
const count = async () => Number((await db.query('select count(*) from public.device_credentials')).rows[0].count);
const provision = (rotate = false) => provisionDeviceCredential(db, { code: 'ESP32-TEST', simulated: false, rotate, root: directory });
jest.setTimeout(30000);

(process.env.PROVISION_TEST_DATABASE_URL ? describe : describe.skip)('real provisioning: isolated DB and filesystem only', () => {
  beforeAll(async () => {
    await db.connect(); connected = true;
    expect((await db.query('select current_database() as name')).rows[0].name).toBe('coldtrack_provision_test');
    // Minimal contract for these scripts, only in this disposable test database.
    await db.query(`create table if not exists public.devices (
      id uuid primary key default gen_random_uuid(), device_code text unique not null,
      is_simulated boolean not null default false, status text not null default 'active');
      create table if not exists public.device_credentials (
      id uuid primary key default gen_random_uuid(), device_id uuid not null references public.devices(id),
      credential_hash text not null, active boolean not null, revoked_at timestamptz,
      provisioning_status text, created_at timestamptz default now());
      create unique index if not exists one_active on public.device_credentials(device_id) where active and revoked_at is null;`);
  });
  beforeEach(async () => {
    directory = mkdtempSync(join(tmpdir(), 'coldtrack-provision-'));
    await db.query('truncate public.device_credentials, public.devices');
    await db.query(`insert into public.devices(device_code, is_simulated, status) values
      ('ESP32-TEST', false, 'active'), ('DISABLED', false, 'disabled'),
      ('SIM-01',true,'active'),('SIM-02',true,'active'),('SIM-03',true,'active'),('SIM-04',true,'active')`);
  });
  afterAll(async () => { if (connected) await db.end(); });
  afterEach(() => {
    if (directory && resolve(dirname(directory)) === resolve(tmpdir()) && basename(directory).startsWith('coldtrack-provision-')) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('accepts exactly one explicit real code, with optional rotation', () => {
    expect(parseRealProvisionArgs(['--device', 'ESP32-TEST'])).toEqual({ code: 'ESP32-TEST', rotate: false });
    expect(parseRealProvisionArgs(['--rotate', '--device', 'ESP32-TEST'])).toEqual({ code: 'ESP32-TEST', rotate: true });
    for (const args of [[], ['--device', '../escape'], ['--device','SIM-01'], ['--device','svc-ingest'],
      ['--device','ESP32-TEST','--all'], ['--device','A','--device','B']]) {
      expect(() => parseRealProvisionArgs(args)).toThrow();
    }
  });
  it('rejects unknown, simulated, disabled and unsafe targets without issuing secrets', async () => {
    for (const code of ['MISSING','SIM-01','DISABLED','../outside','svc-publisher','bad/name','bad\nuser']) {
      await expect(provisionDeviceCredential(db,{code,simulated:false,root:directory})).rejects.toThrow();
    }
    // A valid-looking real code marked as simulated is rejected too.
    await db.query("update public.devices set is_simulated=true where device_code='ESP32-TEST'");
    await expect(provision()).rejects.toThrow();
    expect(await count()).toBe(0);
    expect(existsSync(join(directory,'secrets'))).toBe(false);
    for (const user of ['../escape','svc-other','SIM-05','con','NUL','a.b']) expect(() => secretPath(user,directory)).toThrow();
  });
  it('issues only the requested real credential; repeats without rotation or plaintext in DB', async () => {
    await provision();
    const original = credential(); const secret = parse(original).DEVICE_PASSWORD;
    const row = (await db.query('select * from public.device_credentials')).rows[0];
    expect(await matchesMosquittoHash(secret, row.credential_hash)).toBe(true);
    expect(JSON.stringify(row).includes(secret)).toBe(false);
    await provision(); expect(credential() === original).toBe(true); expect(await count()).toBe(1);
    expect(existsSync(join(directory,'infra/mosquitto/config/acl'))).toBe(false);
  });
  it('rotates explicitly, revokes old hash, and preserves simulator credentials', async () => {
    for (const code of ['SIM-01','SIM-02','SIM-03','SIM-04']) await provisionDeviceCredential(db,{code,simulated:true,root:directory});
    const simSecrets = ['SIM-01','SIM-02','SIM-03','SIM-04'].map(code => readFileSync(secretPath(code,directory),'utf8'));
    await provision(); const oldSecret = parse(credential()).DEVICE_PASSWORD;
    await provision(true); const nextSecret = parse(credential()).DEVICE_PASSWORD;
    expect(nextSecret !== oldSecret).toBe(true);
    const rows = (await db.query(`select c.* from public.device_credentials c join public.devices d on d.id=c.device_id
      where d.device_code='ESP32-TEST' order by c.created_at`)).rows;
    expect(rows.length).toBe(2); expect(rows[0].active).toBe(false); expect(rows[0].revoked_at).not.toBeNull();
    expect(await matchesMosquittoHash(nextSecret,rows[1].credential_hash)).toBe(true);
    expect(['SIM-01','SIM-02','SIM-03','SIM-04'].every((code,i) => readFileSync(secretPath(code,directory),'utf8') === simSecrets[i])).toBe(true);
  });
  it('recovers committed pending file; refuses missing/mismatched active secrets', async () => {
    await provision(); const path = secretPath('ESP32-TEST',directory);
    renameSync(path,path+'.pending'); await provision();
    expect(existsSync(path)).toBe(true); expect(existsSync(path+'.pending')).toBe(false);
    renameSync(path,path+'.saved');
    await expect(provision()).rejects.toThrow();
    renameSync(path+'.saved',path); writeFileSync(path,'DEVICE_CODE=ESP32-TEST\nDEVICE_PASSWORD=wrong\n');
    await expect(provision()).rejects.toThrow(); expect(await count()).toBe(1);
  });
  it('does not undo revocation or reuse a revoked secret during explicit rotation', async () => {
    await provision(); const old = credential();
    await db.query('update public.device_credentials set active=false,revoked_at=now()');
    await expect(provision()).rejects.toThrow();
    expect(credential() === old).toBe(true); expect(await count()).toBe(1);
    await provision(true); expect(credential() !== old).toBe(true); expect(await count()).toBe(2);
  });
  it('keeps SIM repeat, pending recovery and revoked no-op behavior', async () => {
    const sim = () => provisionDeviceCredential(db, { code: 'SIM-01', simulated: true, root: directory });
    await sim(); const path = secretPath('SIM-01',directory); const old = readFileSync(path,'utf8');
    await sim(); expect(readFileSync(path,'utf8') === old).toBe(true); expect(await count()).toBe(1);
    renameSync(path,path+'.pending'); await sim(); expect(existsSync(path)).toBe(true);
    await db.query('update public.device_credentials set active=false,revoked_at=now()');
    await sim(); expect(await count()).toBe(1);
    expect((await db.query('select count(*) from public.device_credentials where active')).rows[0].count).toBe('0');
    expect(readFileSync(path,'utf8') === old).toBe(true);
  });
  it('rejects case-colliding identities before touching Windows credential paths', async () => {
    await db.query("insert into public.devices(device_code,is_simulated) values ('esp32-test',false)");
    await expect(provision()).rejects.toThrow();
    expect(await count()).toBe(0); expect(existsSync(join(directory,'secrets'))).toBe(false);
    const hash = await hashMosquittoCredential('test-only');
    await db.query(`insert into public.device_credentials(device_id,credential_hash,active)
      select id,$1,true from public.devices where lower(device_code)='esp32-test'`,[hash]);
    await expect(syncBroker(db,true,directory)).rejects.toThrow();
    expect(existsSync(join(directory,'infra'))).toBe(false);
  });
  it('restores a previously issued local secret on a fresh DB and rolls back failed inserts', async () => {
    await provision(); const old = credential();
    await db.query('delete from public.device_credentials'); await provision();
    expect(credential() === old).toBe(true);
    await db.query('delete from public.device_credentials');
    await db.query("alter table public.device_credentials add constraint reject_issue check (provisioning_status <> 'provisioned')");
    try { await expect(provision()).rejects.toThrow(); expect(await count()).toBe(0); }
    finally { await db.query('alter table public.device_credentials drop constraint reject_issue'); }
  });
  it('preserves SIM ACL, scopes real ACL, and writes only into the test root', async () => {
    for (const code of ['SIM-01','SIM-02','SIM-03','SIM-04']) await provisionDeviceCredential(db,{code,simulated:true,root:directory});
    // These are disposable test service credentials, not live service credentials.
    for (const service of services) {
      const { secureDirectory } = await import('../scripts/mqtt-local.js');
      secureDirectory(join(directory,'secrets/services')); createSecret(service,secretPath(service,directory));
    }
    await syncBroker(db,false,directory);
    const before = readFileSync(join(directory,'infra/mosquitto/config/acl'),'utf8');
    const simBlock = (s:string) => s.split('\n\n').filter(b => b.startsWith('user SIM-')).join('\n\n');
    await provision(); await syncBroker(db,false,directory);
    const after = readFileSync(join(directory,'infra/mosquitto/config/acl'),'utf8');
    expect(simBlock(after)).toBe(simBlock(before));
    const real = after.split('\n\n').find(b => b.startsWith('user ESP32-TEST'))!;
    expect(real.includes('topic write devices/ESP32-TEST/telemetry')).toBe(true);
    expect(real.includes('topic read devices/ESP32-TEST/sync-acks')).toBe(true);
    expect(real.includes('devices/SIM-')).toBe(false);
    expect(real.includes('topic read devices/ESP32-TEST/commands')).toBe(false);
    expect(after.includes('topic write devices/ESP32-TEST/commands')).toBe(false);
    expect(after.includes('topic write devices/ESP32-TEST/sync-acks')).toBe(true);
    const passwd = readFileSync(join(directory,'infra/mosquitto/config/passwd'),'utf8');
    expect(passwd.includes(parse(credential()).DEVICE_PASSWORD)).toBe(false);
    // Sync cannot import a reserved/service identity disguised as a real device.
    await db.query("insert into public.devices(device_code,is_simulated) values ('svc-bad',false)");
    await db.query(`insert into public.device_credentials(device_id,credential_hash,active)
      select id,$1,true from public.devices where device_code='svc-bad'`,[await hashMosquittoCredential('test-only')]);
    await expect(syncBroker(db,false,directory)).rejects.toThrow();
    expect(readFileSync(join(directory,'infra/mosquitto/config/acl'),'utf8') === after).toBe(true);
  });
});
