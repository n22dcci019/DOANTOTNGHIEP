import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Clock } from './clock.js';
import { SessionStore, type StoredAck } from './session-store.js';

const base = { schema_version:z.literal(1),command_id:z.uuid().transform(v=>v.toLowerCase()),issued_at:z.iso.datetime({offset:true}),expires_at:z.iso.datetime({offset:true}) };
const commandSchema=z.discriminatedUnion('type',[
  z.object({...base,type:z.literal('set_target_range'),config_version_no:z.number().int().min(1),target_min:z.number().min(-25).max(25).multipleOf(0.5),target_max:z.number().min(-25).max(26).multipleOf(0.5)}).strict(),
  z.object({...base,type:z.literal('set_relay_manual'),state:z.enum(['on','off']),duration_seconds:z.number().int().min(1).max(1800).nullable().optional().default(null)}).strict(),
  z.object({...base,type:z.literal('set_relay_auto')}).strict(),
]);
export class Firmware {
  relay: 'on'|'off' = 'off'; mode: 'auto'|'manual' = 'auto';
  private changedAt: number; private deadline: number | null = null; private expiresUtc: number | null = null;
  temperature: number | null = -20; tempOk = true; timeGood = true;
  constructor(readonly device: string, readonly clock: Clock, readonly store: SessionStore) { this.changedAt=clock.monotonic(); }
  get manualExpiresAt() { return this.expiresUtc===null?null:new Date(this.expiresUtc).toISOString(); }
  private change(state:'on'|'off') { if(this.relay!==state) { this.relay=state; this.changedAt=this.clock.monotonic(); } }
  private auto() { this.mode='auto';this.deadline=null;this.expiresUtc=null; }
  tick() {
    if(this.deadline!==null && this.clock.monotonic()>=this.deadline) this.auto();
    if(this.mode==='manual') return;
    if(!this.tempOk || this.temperature===null) return;
    const hot=this.temperature>this.store.state.max;
    const desired=hot?'on':this.temperature<this.store.state.min?'off':this.relay;
    if(desired!==this.relay && this.clock.monotonic()-this.changedAt>=45000) {
      this.change(desired);
    }
  }
  command(input: unknown): StoredAck | undefined {
    const parsed=commandSchema.safeParse(input); if(!parsed.success) return;
    const c=parsed.data; const previous=this.store.state.acks[c.command_id]; if(previous) return { ...previous };
    this.tick();
    const ack:StoredAck={schema_version:1,device_code:this.device,ack_id:randomUUID(),command_id:c.command_id,result:'applied',reason:null,retry_after_seconds:null};
    const reject=(reason:string,retry:number|null=null)=>{ack.result='rejected';ack.reason=reason;ack.retry_after_seconds=retry;};
    if(!this.timeGood) reject('time_unknown');
    else if(this.clock.utc()>=Date.parse(c.expires_at) || this.clock.utc()>=Date.parse(c.issued_at)+30000) reject('expired');
    else if(c.type==='set_target_range') {
      if(c.target_max-c.target_min<2) reject('invalid_range');
      else if(c.config_version_no<=(this.store.state.config_version_no??0)) reject('stale_config_version');
      else { Object.assign(this.store.state,{config_version_no:c.config_version_no,min:c.target_min,max:c.target_max});this.tick(); }
    } else if(c.type==='set_relay_auto') {
      this.auto();this.tick();
    } else if(c.duration_seconds===null) {
      this.change(c.state);this.mode='manual';this.deadline=null;this.expiresUtc=null;
    } else {
      const remaining=45000-(this.clock.monotonic()-this.changedAt);
      if(c.state!==this.relay && remaining>0) reject('min_switch_interval',Math.ceil(remaining/1000));
      else { this.change(c.state);this.mode='manual';this.deadline=this.clock.monotonic()+c.duration_seconds*1000;this.expiresUtc=this.clock.utc()+c.duration_seconds*1000; }
    }
    this.store.state.acks[c.command_id]=ack;this.store.save();return { ...ack };
  }
}
