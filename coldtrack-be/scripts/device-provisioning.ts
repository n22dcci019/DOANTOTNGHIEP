import { existsSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import type pg from 'pg';
import { hashMosquittoCredential, matchesMosquittoHash } from '../libs/credentials/mosquitto-hash.js';
import { assertDeviceIdentity, createSecret, readSecret, root, secretPath, secureDirectory } from './mqtt-local.js';

export function parseRealProvisionArgs(args: string[]) {
  const usage = 'Usage: device:provision:real -- --device CODE [--rotate]';
  try {
    const parsed = parseArgs({ args, options: { device: { type: 'string' }, rotate: { type: 'boolean' } }, tokens: true });
    if (!parsed.values.device || parsed.tokens.filter(t => t.kind === 'option' && t.name === 'device').length !== 1) throw new Error(usage);
    assertDeviceIdentity(parsed.values.device, false);
    return { code: parsed.values.device, rotate: parsed.values.rotate ?? false };
  } catch { throw new Error(usage); }
}

export async function provisionDeviceCredential(db: pg.Client,
  options: { code: string; simulated: boolean; rotate?: boolean; root?: string }) {
  const { code, simulated, rotate = false } = options;
  assertDeviceIdentity(code, simulated);
  const path = secretPath(code, options.root ?? root);
  const pending = path + '.pending';
  await db.query('begin');
  try {
    const device = (await db.query<{ id: string; is_simulated: boolean; status: string }>(
      'select id, is_simulated, status from public.devices where device_code = $1 for update', [code])).rows[0];
    if (!device || device.is_simulated !== simulated || (!simulated && device.status !== 'active')) {
      throw new Error('Expected an existing active real device, or the selected simulator');
    }
    // Windows filenames are case-insensitive even when device_code in PostgreSQL is not.
    if ((await db.query('select 1 from public.devices where lower(device_code) = lower($1) and device_code <> $1 limit 1', [code])).rowCount) {
      throw new Error('Device usernames must not differ only by case');
    }
    const credentials = (await db.query<{ credential_hash: string; active: boolean; revoked_at: Date | null }>(
      'select credential_hash, active, revoked_at from public.device_credentials where device_id = $1 for update', [device.id])).rows;
    const current = credentials.find(c => c.active && !c.revoked_at);
    secureDirectory(dirname(path));
    // Recover a committed rotation whose final file rename was interrupted.
    if (current && existsSync(pending) && await matchesMosquittoHash(readSecret(code, pending), current.credential_hash)) renameSync(pending, path);
    if (!rotate && current) {
      if (!existsSync(path) || !await matchesMosquittoHash(readSecret(code, path), current.credential_hash)) {
        throw new Error('Missing or mismatched device secret; explicit rotation required');
      }
    } else if (rotate || !credentials.length) {
      const reuse = !rotate && existsSync(path);
      const password = reuse ? readSecret(code, path) : createSecret(code, pending);
      const hash = await hashMosquittoCredential(password);
      await db.query(`update public.device_credentials set active = false, revoked_at = coalesce(revoked_at, now())
        where device_id = $1 and active`, [device.id]);
      await db.query(`insert into public.device_credentials (device_id, credential_hash, active, provisioning_status)
        values ($1, $2, true, 'provisioned')`, [device.id, hash]);
      await db.query('commit');
      if (!reuse) renameSync(pending, path);
      return;
    } else if (!simulated) {
      throw new Error('Credential is revoked; explicit rotation required');
    }
    // Preserve simulator no-op behavior after revocation, without reactivating it.
    await db.query('commit');
    rmSync(pending, { force: true });
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}
