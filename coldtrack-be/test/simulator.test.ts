import { describe,it,expect,afterEach } from '@jest/globals';
import { mkdtempSync,rmSync,readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,dirname,basename,resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { RealClock,VirtualClock } from '../apps/simulator/src/clock.js';
import { SessionStore } from '../apps/simulator/src/session-store.js';
import { Journal } from '../apps/simulator/src/journal.js';
import { Firmware } from '../apps/simulator/src/firmware-behavior.js';
import { Simulator } from '../apps/simulator/src/mqtt-client.js';
import { runScenario } from '../apps/simulator/src/scenario-runner.js';

const dirs:string[]=[];
function directory(){const path=mkdtempSync(join(tmpdir(),'coldtrack-sim-'));dirs.push(path);return path;}
afterEach(()=>{for(const path of dirs.splice(0)){const target=resolve(path);if(dirname(target)!==resolve(tmpdir())||!basename(target).startsWith('coldtrack-sim-'))throw Error('Unsafe fixture cleanup path');rmSync(target,{recursive:true,force:true});}});
function fixture(){const clock=new VirtualClock(Date.parse('2026-12-02T00:00:00Z'));const store=new SessionStore(join(directory(),'SIM-01.json'));const f=new Firmware('SIM-01',clock,store);return {clock,store,f};}
function command(clock:VirtualClock,extra:Record<string,unknown>={}){const c:Record<string,unknown>={schema_version:1,command_id:randomUUID(),type:'set_relay_manual',state:'off',duration_seconds:600,issued_at:new Date(clock.utc()).toISOString(),expires_at:new Date(clock.utc()+30000).toISOString(),...extra};if(c.type==='set_target_range'){delete c.state;delete c.duration_seconds;}return c;}

describe('simulator clock',()=>{
  it('virtual clock advances UTC and monotonic together without sleeping',()=>{const c=new VirtualClock(1000);c.advance(600000);expect(c.utc()).toBe(601000);expect(c.monotonic()).toBe(600000);expect(()=>c.advance(-1)).toThrow();});
  it('real clock exposes UTC and nonnegative monotonic time',()=>{const c=new RealClock();expect(Math.abs(c.utc()-Date.now())).toBeLessThan(100);expect(c.monotonic()).toBeGreaterThanOrEqual(0);});
});
describe('simulator session store',()=>{
  it('session_seq survives new instances and increases before online',()=>{const path=join(directory(),'SIM-01.json');expect(new SessionStore(path).connected()).toBe(1);expect(new SessionStore(path).connected()).toBe(2);expect(new SessionStore(path).state.session_seq).toBe(2);});
  it('config and command ACKs persist atomically across reboot',()=>{const {clock,store,f}=fixture();const c=command(clock,{type:'set_target_range',config_version_no:28,target_min:-22,target_max:-18});const ack=f.command(c);const reboot=new Firmware('SIM-01',clock,new SessionStore(store.path));expect(reboot.store.state.config_version_no).toBe(28);expect(reboot.command(c)).toEqual(ack);expect(reboot.mode).toBe('auto');});
});
describe('simulator journal',()=>{
  it('persists exact bytes before transport, across reopening, until matching kind and ID',()=>{const path=join(directory(),'SIM-01.journal');const j=new Journal(path);const r={kind:'telemetry' as const,id:randomUUID(),topic:'devices/SIM-01/telemetry',bytes:'{ "is_backfill": false }',order:1};j.put(r);expect(readFileSync(path,'utf8')).toContain('is_backfill');const reopened=new Journal(path);expect(reopened.pending()).toEqual([r]);expect(reopened.acknowledge('event',r.id)).toBe(false);expect(reopened.acknowledge('telemetry',randomUUID())).toBe(false);expect(reopened.pending()).toHaveLength(1);expect(reopened.acknowledge('telemetry',r.id)).toBe(true);expect(new Journal(path).pending()).toEqual([]);});
  it('rejects changing a pending payload, including is_backfill',()=>{const j=new Journal(join(directory(),'a.journal'));const r={kind:'telemetry' as const,id:randomUUID(),topic:'a',bytes:'false',order:1};j.put(r);expect(()=>j.put({...r,bytes:'true'})).toThrow('Immutable');expect(j.pending()).toEqual([r]);});
  it('keeps retry order and acknowledgement tombstones durable',()=>{const j=new Journal(join(directory(),'a.journal'));for(const n of [3,1,2])j.put({kind:'event',id:String(n),topic:'a',bytes:String(n),order:n});j.acknowledge('event','2');expect(new Journal(j.path).pending().map(r=>r.id)).toEqual(['1','3']);});
});
describe('simulator firmware',()=>{
  it('hysteresis holds at both boundaries and guards every change for 45 seconds',()=>{const {f,clock}=fixture();f.temperature=-17;clock.advance(44999);f.tick();expect(f.relay).toBe('off');clock.advance(1);f.tick();expect(f.relay).toBe('on');f.temperature=-22;clock.advance(45000);f.tick();expect(f.relay).toBe('on');f.temperature=-23;f.tick();expect(f.relay).toBe('off');});
  it('early manual relay change rejects and is never silently queued',()=>{const {f,clock}=fixture();clock.advance(1000);const c=command(clock,{state:'on'});expect(f.command(c)).toMatchObject({result:'rejected',reason:'min_switch_interval',retry_after_seconds:44});clock.advance(50000);f.tick();expect(f.relay).toBe('off');expect(f.command(c)?.result).toBe('rejected');});
  it('manual same-state does not fabricate a relay transition',()=>{const {f,clock}=fixture();clock.advance(45000);expect(f.command(command(clock))?.result).toBe('applied');f.temperature=-17;f.tick();expect(f.relay).toBe('on');expect(f.mode).toBe('auto');});
  it('overheat during manual off waits for guard then cancels manual mode',()=>{const {f,clock}=fixture();f.temperature=-17;clock.advance(45000);f.tick();clock.advance(45000);f.temperature=-20;expect(f.command(command(clock))?.result).toBe('applied');f.temperature=-17;clock.advance(44999);f.tick();expect(f.mode).toBe('manual');clock.advance(1);f.tick();expect(f.relay).toBe('on');expect(f.mode).toBe('auto');expect(f.manualExpiresAt).toBeNull();});
  it('manual expires at 600 seconds; duplicate command and reboot do not restart deadline',()=>{const {f,clock,store}=fixture();const c=command(clock);const ack=f.command(c);clock.advance(599000);expect(f.command(c)).toEqual(ack);expect(f.mode).toBe('manual');clock.advance(1000);f.tick();expect(f.mode).toBe('auto');expect(f.command(c)).toEqual(ack);expect(f.mode).toBe('auto');expect(new Firmware('SIM-01',clock,new SessionStore(store.path)).mode).toBe('auto');});
  it('rejects a command at the immutable 30-second expiry boundary',()=>{const {f,clock}=fixture();const c=command(clock);clock.advance(30000);expect(f.command(c)).toMatchObject({result:'rejected',reason:'expired'});});
  it('config 27 after 28 is stale and reboot preserves version 28',()=>{const {f,clock,store}=fixture();expect(f.command(command(clock,{type:'set_target_range',config_version_no:28,target_min:-22,target_max:-18}))?.result).toBe('applied');expect(f.command(command(clock,{type:'set_target_range',config_version_no:27,target_min:-22,target_max:-18}))).toMatchObject({result:'rejected',reason:'stale_config_version'});expect(new SessionStore(store.path).state.config_version_no).toBe(28);});
  it('bad sensor does not drive auto, unknown UTC rejects expiring commands',()=>{const {f,clock}=fixture();f.tempOk=false;f.temperature=-10;clock.advance(60000);f.tick();expect(f.relay).toBe('off');f.timeGood=false;expect(f.command(command(clock))?.reason).toBe('time_unknown');});
});
describe('simulator client and scenario runner',()=>{
  it('rejects physical devices and non-TLS transports before any network access',()=>{const opts={device:'CT-001',password:'secret',url:'mqtts://localhost:8883',caFile:'unused',directory:directory()};expect(()=>new Simulator(opts)).toThrow('SIM-01');expect(()=>new Simulator({...opts,device:'SIM-01',url:'mqtt://localhost'})).toThrow('TLS');});
  it('offline samples freeze complete backfill bytes and log only identifiers',async()=>{const logs:Record<string,unknown>[]=[];const sim=new Simulator({device:'SIM-01',password:'private-secret',url:'mqtts://localhost:8883',caFile:'unused',directory:directory(),clock:new VirtualClock(),log:r=>logs.push(r)});const sample=await sim.sample();expect(sample.is_backfill).toBe(true);expect(sample.sensor_status).toEqual({temp:'ok',humidity:'ok',door:'ok',gps:'ok'});expect(sim.journal.pending()[0].bytes).toBe(JSON.stringify(sample));expect(JSON.stringify(logs)).not.toContain('private-secret');});
  it('runs local control every virtual second and checks explicit expectations',async()=>{const sim=new Simulator({device:'SIM-01',password:'secret',url:'mqtts://localhost:8883',caFile:'unused',directory:directory(),clock:new VirtualClock(),log:()=>{}});await runScenario(sim,{id:'unit',seed:1,description:'guard',expectations:['on at 45s'],actions:[{at:0,observe:{temperature:-17}},{at:45000,sample:true,expect:{relay:'on'}}]},async()=>{},async()=>{throw Error('Virtual time must not sleep');});expect(sim.clock.monotonic()).toBe(45000);});
});
