import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { dirname } from 'node:path';
export type JournalRecord = { kind: 'telemetry' | 'event' | 'command_ack'; id: string; topic: string; bytes: string; order: number };
// Append-only WAL: acknowledged records remain as tombstones on disk. A missing
// acknowledgement never removes a pending payload; MQTT PUBACK is not consulted.
export class Journal {
  private readonly records = new Map<string, JournalRecord>();
  constructor(readonly path: string) {
    mkdirSync(dirname(path), { recursive: true });
    if (existsSync(path)) for (const line of readFileSync(path,'utf8').split('\n').filter(Boolean)) {
      const entry = JSON.parse(line) as { put?: JournalRecord; ack?: string };
      if (entry.put) this.records.set(`${entry.put.kind}:${entry.put.id}`,entry.put);
      if (entry.ack) this.records.delete(entry.ack);
    }
  }
  private append(entry: unknown) {
    const fd = openSync(this.path,'a',0o600);
    try { const buffer = Buffer.from(JSON.stringify(entry)+'\n'); let n=0; while(n<buffer.length) n+=writeSync(fd,buffer,n,buffer.length-n); fsyncSync(fd); }
    finally { closeSync(fd); }
  }
  put(record: JournalRecord) {
    const key = `${record.kind}:${record.id}`; const old=this.records.get(key);
    if(old) { if(old.bytes!==record.bytes) throw new Error('Immutable journal payload conflict'); return; }
    this.append({ put: record }); this.records.set(key, { ...record });
  }
  acknowledge(kind: string, id: string) {
    const key=`${kind}:${id}`; if(!this.records.has(key)) return false;
    this.append({ ack:key }); this.records.delete(key); return true;
  }
  pending() { return [...this.records.values()].sort((a,b)=>a.order-b.order).map(r=>({ ...r })); }
}
