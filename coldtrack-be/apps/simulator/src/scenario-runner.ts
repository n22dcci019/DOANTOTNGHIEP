import type { Observation, Simulator } from './mqtt-client.js';
import { VirtualClock } from './clock.js';
export type Action={at:number;observe?:Observation;sample?:boolean;network?:boolean;reboot?:boolean;command?:{type:'set_relay_manual';state:'on'|'off';duration_seconds?:number|null;key:string}|{type:'set_relay_auto';key:string}|{type:'set_target_range';config_version_no:number;target_min:number;target_max:number;key:string};expect?:{relay?:string;mode?:string;config?:number};note?:string};
export type Scenario={id:string;seed:number;description:string;actions:Action[];expectations:string[]};
export type CommandAction=NonNullable<Action['command']>;
// The command adapter is supplied by the integration harness/admin runner. It
// sends through the actual API/publisher; the simulator never impersonates it.
export async function runScenario(sim:Simulator,scenario:Scenario,command:(action:CommandAction)=>Promise<void>,delay:(ms:number)=>Promise<void>,reboot?:()=>Promise<Simulator>) {
  let elapsed=0;
  for(const action of scenario.actions){
    if(action.at<elapsed)throw new Error('Scenario actions must be ordered');
    while(elapsed<action.at){const step=Math.min(1000,action.at-elapsed);
      if(sim.clock instanceof VirtualClock)sim.clock.advance(step);else await delay(step);
      sim.tick();elapsed+=step;
    }
    if(action.observe)sim.observe(action.observe);
    if(action.network===false)await sim.disconnect();
    if(action.network===true)await sim.connect();
    if(action.reboot){if(!reboot)throw new Error('Reboot adapter required');sim=await reboot();}
    if(action.command)await command(action.command);
    if(action.sample)await sim.sample();
    if(action.expect){const e=action.expect;
      if(e.relay!==undefined&&sim.firmware.relay!==e.relay)throw new Error(`${scenario.id}: relay mismatch at ${elapsed}`);
      if(e.mode!==undefined&&sim.firmware.mode!==e.mode)throw new Error(`${scenario.id}: mode mismatch at ${elapsed}`);
      if(e.config!==undefined&&sim.store.state.config_version_no!==e.config)throw new Error(`${scenario.id}: config mismatch at ${elapsed}`);
    }
  }
  return sim;
}
