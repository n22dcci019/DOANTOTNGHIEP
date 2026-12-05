import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function durableWrite(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.tmp`; const fd = openSync(temp, 'w', 0o600);
  try { writeFileSync(fd, JSON.stringify(value)); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(temp, path);
  // Directory fsync is supported on the production Linux volume, not Windows.
  if (process.platform !== 'win32') { const dir = openSync(dirname(path), 'r'); try { fsyncSync(dir); } finally { closeSync(dir); } }
}
export type StoredAck = { schema_version: 1; device_code: string; ack_id: string; command_id: string;
  result: 'applied' | 'rejected' | 'failed'; reason: string | null; retry_after_seconds: number | null };
export type PersistentState = { session_seq: number; config_version_no: number | null; min: number; max: number;
  acks: Record<string, StoredAck> };
export class SessionStore {
  readonly state: PersistentState;
  constructor(readonly path: string) {
    this.state = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { session_seq: 0,config_version_no: null,min: -22,max: -18,acks: {} };
    if (!Number.isSafeInteger(this.state.session_seq) || this.state.session_seq < 0 || typeof this.state.acks !== 'object') throw new Error('Corrupt simulator state');
  }
  save() { durableWrite(this.path, this.state); }
  connected() {
    if (this.state.session_seq >= Number.MAX_SAFE_INTEGER) throw new Error('Session counter exhausted');
    this.state.session_seq++; this.save(); return this.state.session_seq;
  }
}
