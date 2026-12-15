import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';

// Keep the API key and the firmware header out of Git and Docker build contexts.
// Re-running after a partial setup reuses the original key.
const secrets = new URL('../secrets/', import.meta.url);
const file = new URL('network.env', secrets);
const header = new URL('../../smart-cold-chain-main/include/network_key.h', import.meta.url);
mkdirSync(secrets, { recursive: true });
if (!existsSync(file)) {
  if (existsSync(header)) throw new Error('Restore secrets/network.env before provisioning.');
  writeFileSync(file, 'NETWORK_KEY_CT_001=' + randomBytes(32).toString('hex') + '\n', { flag: 'wx', mode: 0o600 });
}
const key = parseEnv(readFileSync(file, 'utf8')).NETWORK_KEY_CT_001;
if (!/^[0-9a-f]{64}$/i.test(key)) throw new Error('Invalid CT-001 network key');
const bytes = key.match(/../g).map(byte => '0x' + byte).join(', ');
const source = '#pragma once\nstatic constexpr unsigned char NETWORK_KEY[32] = {' + bytes + '};\n';
if (!existsSync(header)) writeFileSync(header, source, { flag: 'wx', mode: 0o600 });
if (readFileSync(header, 'utf8') !== source) throw new Error('CT-001 network keys differ');
const recovery = new URL('CT-001-recovery.txt', secrets);
const password = createHmac('sha256', Buffer.from(key, 'hex')).update('CT-001 recovery').digest('hex').slice(0, 20);
if (!existsSync(recovery)) writeFileSync(recovery, password + '\n', { flag: 'wx', mode: 0o600 });
if (readFileSync(recovery, 'utf8').trim() !== password) throw new Error('Recovery credentials differ');
console.log('CT-001 network key pair verified');
