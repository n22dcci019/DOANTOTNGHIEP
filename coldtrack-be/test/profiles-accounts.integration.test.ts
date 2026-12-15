import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Logger, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'dotenv';
import pg from 'pg';
import { ApiModule, configureApi } from '../libs/api/api.module.js';
import { AccountsModule } from '../apps/api/src/accounts/accounts.module.js';
import { errorStatus } from '../libs/api/errors.js';

@Module({ imports: [ConfigModule.forRoot({
  isGlobal: true, envFilePath: resolve('..', '.env'),
}), ApiModule, AccountsModule] })
class ProfilesTestModule {}

describe('profiles and account management (real PostgreSQL and Supabase Auth)', () => {
  const env = { ...parse(readFileSync('../.env')), ...process.env };
  const db = new pg.Client({ connectionString: env.DATABASE_URL });
  let app: INestApplication | undefined;
  let base: string;
  let auth: SupabaseClient;
  let client: SupabaseClient;
  const logs: string[] = [];
  const tokens: string[] = [];
  const passwords: string[] = [];
  const accounts: Record<string, { id: string; token: string; email: string }> = {};
  // Keep generated addresses within email's 64-character local-part limit.
  const prefix = `be22-${randomUUID().slice(0, 8)}`;
  const logger = { log: () => undefined, debug: () => undefined, verbose: () => undefined,
    warn: (message: unknown) => logs.push(String(message)), error: (message: unknown) => logs.push(String(message)),
    fatal: (message: unknown) => logs.push(String(message)) };

  beforeAll(async () => {
    const status = JSON.parse(execFileSync(process.execPath, [resolve('node_modules/supabase/dist/supabase.js'),
      'status', '--workdir', '..', '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })) as {
        API_URL: string; SERVICE_ROLE_KEY: string; ANON_KEY: string;
      };
    auth = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    client = createClient(status.API_URL, status.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    await db.connect();
    for (const name of ['admin', 'customer']) {
      const email = `${prefix}-${name}@example.test`; const password = `Test-${randomUUID()}!`;
      passwords.push(password);
      const created = await auth.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { coldtrack_seed: 'profiles-test' } });
      if (created.error || !created.data.user) throw new Error('Auth fixture creation failed');
      const id = created.data.user.id;
      await db.query('insert into public.profiles(id,full_name,email) values($1,$2,$3)', [id, name, email]);
      await db.query("insert into public.account_access(user_id,role_id,status) select $1,id,'active' from public.roles where code=$2", [id, name]);
      const login = await client.auth.signInWithPassword({ email, password });
      if (login.error || !login.data.session) throw new Error('Auth fixture login failed');
      tokens.push(login.data.session.access_token);
      accounts[name] = { id, token: login.data.session.access_token, email };
    }
    Logger.overrideLogger(logger);
    app = await NestFactory.create(ProfilesTestModule, { logger }); configureApi(app);
    await app.listen(0, '127.0.0.1'); base = `${await app.getUrl()}/api/v1`;
  }, 60000);

  afterAll(async () => {
    await app?.close(); Logger.overrideLogger(new Logger()); await db.end();
    // These fixtures have committed append-only audit rows referencing profiles.
    // Do not weaken immutability for cleanup. npm test's subsequent seed reset
    // removes the entire fixture dataset before restoring the demo environment.
  });

  function request(path: string, body: unknown, who: string | null = 'admin', key: string | null = randomUUID(), method = 'POST') {
    return fetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json',
      ...(who ? { Authorization: `Bearer ${accounts[who].token}` } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    }, body: JSON.stringify(body) });
  }
  async function error(response: Response, status: number, code: string) {
    expect(response.status).toBe(status);
    const body = await response.json() as { error: { code: string; message: string; details: unknown; request_id: string } };
    expect(Object.keys(body)).toEqual(['error']);
    expect(Object.keys(body.error).sort()).toEqual(['code', 'details', 'message', 'request_id']);
    expect(body.error.code).toBe(code); expect(body.error.request_id).toBe(response.headers.get('X-Request-Id'));
    expect(body.error.request_id).toBeTruthy(); expect(typeof body.error.message).toBe('string');
    expect(JSON.stringify(body)).not.toMatch(/23505|SQL|constraint|stack|profiles_email_lower_unique/);
    if (code !== 'VERSION_CONFLICT') expect(body.error.details).toBeNull();
    return body.error;
  }
  async function version(who: string) {
    return (await db.query<{ version: number }>('select version from public.profiles where id=$1', [accounts[who].id])).rows[0].version;
  }
  it('a: profile version and case-insensitive email uniqueness exist', async () => {
    expect((await db.query("select data_type from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='version'")).rows[0].data_type).toBe('integer');
    expect((await db.query("select indexdef from pg_indexes where indexname='profiles_email_lower_unique'")).rowCount).toBe(1);
  });
  it('loads the current active profile and role', async () => {
    for (const who of ['admin', 'customer']) {
      const response = await fetch(`${base}/me`, { headers: { Authorization: `Bearer ${accounts[who].token}` } });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        id: accounts[who].id, email: accounts[who].email, role_code: who, status: 'active', version: await version(who),
      });
    }
  });
  it('b: admin and customer update only their own profile', async () => {
    for (const who of ['admin', 'customer']) {
      const response = await request('/me', { full_name: `${who} changed`, version: await version(who) }, who, randomUUID(), 'PATCH');
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ id: accounts[who].id, full_name: `${who} changed` });
    }
    await error(await request(`/me/${accounts.customer.id}`, { full_name: 'Hacked', version: 1 }, 'admin', randomUUID(), 'PATCH'), 404, 'NOT_FOUND');
  });
  it('c: optimistic version increments and stale writes report current_version', async () => {
    const before = await version('customer');
    const good = await request('/me', { full_name: 'Versioned', version: before }, 'customer', randomUUID(), 'PATCH');
    expect(good.status).toBe(200); expect(await good.json()).toMatchObject({ version: before + 1 });
    const bad = await error(await request('/me', { full_name: 'Stale', version: before }, 'customer', randomUUID(), 'PATCH'), 409, 'VERSION_CONFLICT');
    expect(bad.details).toEqual({ current_version: before + 1 });
  });
  it('d: rejects foreign/malformed phone numbers, accepts Vietnamese and strips spaces', async () => {
    for (const phone of ['12345', '+12025550123']) await error(await request('/me', { phone, version: await version('customer') }, 'customer', randomUUID(), 'PATCH'), 400, 'VALIDATION_FAILED');
    for (const phone of ['0912345678', '+84912345678', '0 912 345 678']) {
      const response = await request('/me', { phone, version: await version('customer') }, 'customer', randomUUID(), 'PATCH');
      expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ phone: phone.replace(/\s/g, '') });
    }
  });
  it('e,q: case-insensitive email conflict returns CONFLICT 409; Auth email stays unchanged', async () => {
    expect(errorStatus.CONFLICT).toBe(409);
    await error(await request('/me', { email: accounts.admin.email.toUpperCase(), version: await version('customer') }, 'customer', randomUUID(), 'PATCH'), 409, 'CONFLICT');
    const response = await request('/me', { email: `${prefix}-changed@example.test`, version: await version('customer') }, 'customer', randomUUID(), 'PATCH');
    expect(response.status).toBe(200);
    expect((await auth.auth.admin.getUserById(accounts.customer.id)).data.user?.email).toBe(accounts.customer.email);
  });
  it('l: suspension blocks all authenticated account routes; activation restores access', async () => {
    expect((await request(`/accounts/${accounts.customer.id}/suspend`, {})).status).toBe(200);
    await error(await request('/me', { full_name: 'Blocked', version: await version('customer') }, 'customer', randomUUID(), 'PATCH'), 403, 'ACCOUNT_INACTIVE');
    for (const action of ['suspend', 'activate']) await error(await request(`/accounts/${accounts.admin.id}/${action}`, {}, 'customer'), 403, 'ACCOUNT_INACTIVE');
    expect((await request(`/accounts/${accounts.customer.id}/activate`, {})).status).toBe(200);
    expect((await request('/me', { full_name: 'Restored', version: await version('customer') }, 'customer', randomUUID(), 'PATCH')).status).toBe(200);
  });
  it('m: admin cannot suspend self; customer cannot manage accounts', async () => {
    await error(await request(`/accounts/${accounts.admin.id}/suspend`, {}), 422, 'UNPROCESSABLE');
    await error(await request(`/accounts/${accounts.admin.id}/suspend`, {}, 'customer'), 403, 'FORBIDDEN');
  });
  it('n: profile replay increments version once', async () => {
    const profileKey = randomUUID(); const oldVersion = await version('customer'); const patch = { full_name: 'Replay', version: oldVersion };
    const p1 = await request('/me', patch, 'customer', profileKey, 'PATCH'); expect(p1.status).toBe(200); const saved = await p1.json();
    const p2 = await request('/me', patch, 'customer', profileKey, 'PATCH'); expect(p2.status).toBe(200); expect(await p2.json()).toEqual(saved);
    expect(await version('customer')).toBe(oldVersion + 1);
  });
  it('o: every successful write has the correct audit entity/actor and no token/password/plain email', async () => {
    const rows = (await db.query(`select * from public.audit_logs where actor_id in
      (select id from public.profiles where email like $1)`, [`${prefix}%`])).rows;
    for (const [action, entity] of [['profiles.update', 'profiles'], ['account.suspend', 'account_access'], ['account.activate', 'account_access']]) {
      expect(rows.some(row => row.action === action && row.entity === entity)).toBe(true);
    }
    for (const row of rows) {
      if (row.action === 'profiles.update') expect(row.actor_id).toBe(row.entity_id);
      if (['account.suspend', 'account.activate'].includes(row.action)) expect(row.actor_id).toBe(accounts.admin.id);
      expect(JSON.stringify(row.payload)).not.toMatch(/token|password|@example\.test/);
    }
    const text = `${JSON.stringify(rows)}\n${logs.join('\n')}`;
    for (const secret of [...tokens, ...passwords]) expect(text).not.toContain(secret);
  });
  it('r: validation/key failures have the standard error shape', async () => {
    await error(await request('/me', { full_name: 'Missing version' }, 'customer', randomUUID(), 'PATCH'), 400, 'VALIDATION_FAILED');
    await error(await request('/me', { version: await version('customer') }, 'customer', null, 'PATCH'), 400, 'IDEMPOTENCY_KEY_REQUIRED');
    await error(await request('/me', { email: 'invalid', version: await version('customer') }, 'customer', randomUUID(), 'PATCH'), 400, 'VALIDATION_FAILED');
  });
});
