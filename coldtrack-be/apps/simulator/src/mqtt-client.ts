import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { connectAsync, type MqttClient } from 'mqtt';
import { isLocalBrokerHost, parseProtocolVersion, tlsOptionsForUrl } from '../../../libs/platform/mqtt-tls.js';
import { telemetrySchema } from '../../ingest/src/schemas.js';
import { RealClock, type Clock } from './clock.js';
import { Firmware } from './firmware-behavior.js';
import { Journal, type JournalRecord } from './journal.js';
import { SessionStore } from './session-store.js';

export type Observation={temperature?:number|null;door?:boolean;timeGood?:boolean;humidity?:number;gpsOk?:boolean;tempOk?:boolean;doorOk?:boolean;humidityOk?:boolean};
export type SimulatorOptions={device:string;password:string;url:string;caFile?:string;username?:string;directory:string;clock?:Clock;log?:(record:Record<string,unknown>)=>void};
export class Simulator {
  readonly boot=randomUUID(); readonly store:SessionStore;readonly journal:Journal;readonly firmware:Firmware; readonly clock:Clock;
  private client?:MqttClient;private sequence=0;private order=0;private connection?:string;private syncing?:Promise<void>;private announced=false;
  private readonly log:(record:Record<string,unknown>)=>void;
  door=false;humidity=60;gpsOk=true;doorOk=true;humidityOk=true;
  constructor(private readonly options:SimulatorOptions) {
    if(!/^SIM-0[1-4]$/.test(options.device)) throw new Error('Simulator only supports SIM-01 through SIM-04');
    const url=new URL(options.url);if(url.protocol!=='mqtts:'||url.username||url.password||!options.password) throw new Error('Simulator requires own credential and TLS');
    this.clock=options.clock??new RealClock();this.log=options.log??(r=>console.log(JSON.stringify(r)));
    this.store=new SessionStore(join(options.directory,`${options.device}.json`));
    this.journal=new Journal(join(options.directory,`${options.device}.journal`));
    this.order=Math.max(0,...this.journal.pending().map(r=>r.order));
    this.firmware=new Firmware(options.device,this.clock,this.store);
  }
  get connected() { return this.client?.connected===true; }
  private status(state:'online'|'offline') { return {schema_version:1,device_code:this.options.device,state,boot_id:this.boot,
    connection_id:this.connection,connection_boot_id:this.boot,...(state==='online'?{session_seq:this.store.state.session_seq}:{})}; }
  async connect() {
    if(this.connected) return;
    await this.client?.endAsync(true); this.connection=randomUUID();
    const url=new URL(this.options.url);
    const local=isLocalBrokerHost(url.hostname);
    const tls=tlsOptionsForUrl(url,this.options.caFile);
    const client=await connectAsync(this.options.url,{username:this.options.username||this.options.device,password:this.options.password,
      ...tls,protocolVersion:parseProtocolVersion(process.env.MQTT_PROTOCOL_VERSION),reconnectPeriod:0,connectTimeout:local?5000:10000,
      clean:true,clientId:`sim-${this.options.device}-${this.connection}`,queueQoSZero:false,
      will:{topic:`devices/${this.options.device}/status`,payload:Buffer.from(JSON.stringify(this.status('offline'))),qos:1,retain:true}});
    this.client=client;client.on('error',()=>this.log({event:'simulator_transport_error',device_code:this.options.device}));
    client.on('message',(topic,bytes)=>{void this.receive(topic,bytes).catch(()=>this.log({event:'simulator_receive_failed',device_code:this.options.device}));});
    try {
      this.store.connected();
      await client.subscribeAsync([`devices/${this.options.device}/commands`,`devices/${this.options.device}/sync-acks`],{qos:1});
      await client.publishAsync(`devices/${this.options.device}/status`,JSON.stringify(this.status('online')),{qos:1,retain:true});
      this.log({event:'simulator_online',device_code:this.options.device,boot_id:this.boot,session_seq:this.store.state.session_seq});
      await this.flush();
      if(!this.announced){await this.event('simulator_boot',{boot_id:this.boot});this.announced=true;}
    }catch(error){await client.endAsync(true);throw error;}
  }
  async disconnect(graceful=true) {
    const client=this.client;if(!client)return;
    if(graceful && client.connected) await client.publishAsync(`devices/${this.options.device}/status`,JSON.stringify(this.status('offline')),{qos:1,retain:true});
    await client.endAsync(!graceful);this.client=undefined;
  }
  observe(value:Observation) {
    if(value.temperature!==undefined)this.firmware.temperature=value.temperature;
    if(value.tempOk!==undefined)this.firmware.tempOk=value.tempOk;
    if(value.timeGood!==undefined)this.firmware.timeGood=value.timeGood;
    if(value.door!==undefined)this.door=value.door;
    if(value.humidity!==undefined)this.humidity=value.humidity;
    if(value.gpsOk!==undefined)this.gpsOk=value.gpsOk;
    if(value.doorOk!==undefined)this.doorOk=value.doorOk;
    if(value.humidityOk!==undefined)this.humidityOk=value.humidityOk;
    this.tick();
  }
  private transition(before:string){const after=`${this.firmware.relay}:${this.firmware.mode}`;if(before!==after){
    const id=randomUUID();this.enqueue('event',id,'events',{schema_version:1,event_id:id,device_code:this.options.device,type:'simulator_control_changed',
      measured_at:this.firmware.timeGood?new Date(this.clock.utc()).toISOString():null,payload:{relay_state:this.firmware.relay,control_mode:this.firmware.mode,monotonic_ms:this.clock.monotonic()}});
    void this.flush().catch(()=>this.log({event:'simulator_event_pending',device_code:this.options.device}));
  }}
  tick(){const before=`${this.firmware.relay}:${this.firmware.mode}`;this.firmware.tick();this.transition(before);}
  private enqueue(kind:JournalRecord['kind'],id:string,suffix:string,payload:unknown) {
    const record={kind,id,topic:`devices/${this.options.device}/${suffix}`,bytes:JSON.stringify(payload),order:++this.order};
    this.journal.put(record);return record;
  }
  async sample() {
    this.tick();const f=this.firmware;
    const payload=telemetrySchema.parse({schema_version:1,message_id:randomUUID(),device_code:this.options.device,boot_id:this.boot,
      sequence_no:++this.sequence,monotonic_ms:this.clock.monotonic(),measured_at_device:f.timeGood?new Date(this.clock.utc()).toISOString():null,
      time_source:f.timeGood?'ntp':'unknown',time_quality:f.timeGood?'good':'unknown',is_backfill:!this.connected,
      config_version_no:this.store.state.config_version_no,temperature_c:f.temperature,humidity_pct:this.humidity,door_open:this.door,
      relay_state:f.relay,control_mode:f.mode,manual_expires_at:f.manualExpiresAt,
      gps:{fix:this.gpsOk,lat:this.gpsOk?10.7769:null,lng:this.gpsOk?106.7009:null},
      sensor_status:{temp:f.tempOk?'ok':'lỗi',humidity:this.humidityOk?'ok':'lỗi',door:this.doorOk?'ok':'lỗi',gps:this.gpsOk?'ok':'lỗi'}});
    this.enqueue('telemetry',payload.message_id,'telemetry',payload);
    this.log({event:'simulator_sample',device_code:this.options.device,boot_id:this.boot,sequence_no:this.sequence,is_backfill:payload.is_backfill});
    await this.flush();return payload;
  }
  async event(type:string,payload:Record<string,unknown>={}) {
    const id=randomUUID();this.enqueue('event',id,'events',{schema_version:1,event_id:id,device_code:this.options.device,type,
      measured_at:this.firmware.timeGood?new Date(this.clock.utc()).toISOString():null,payload});await this.flush();return id;
  }
  private async receive(topic:string,bytes:Buffer) {
    let value:unknown;try{value=JSON.parse(bytes.toString('utf8'));}catch{return;}
    if(topic===`devices/${this.options.device}/sync-acks`){
      if(typeof value==='object'&&value!==null&&'device_code'in value&&value.device_code===this.options.device&&'schema_version'in value&&value.schema_version===1&&'kind'in value&&'message_id'in value&&typeof value.kind==='string'&&typeof value.message_id==='string')this.journal.acknowledge(value.kind,value.message_id);
    }else if(topic===`devices/${this.options.device}/commands`){
      const before=`${this.firmware.relay}:${this.firmware.mode}`;const ack=this.firmware.command(value);this.transition(before);if(ack){this.enqueue('command_ack',ack.ack_id,'command-acks',ack);await this.flush();if(ack.result==='applied')await this.sample();}
    }
  }
  async flush() {
    if(this.syncing)return this.syncing;
    this.syncing=(async()=>{const sent=new Set<string>();while(this.client?.connected){
      const record=this.journal.pending().find(r=>!sent.has(`${r.kind}:${r.id}`));if(!record)break;
      sent.add(`${record.kind}:${record.id}`);
      let timer:NodeJS.Timeout|undefined;
      const timeoutMs=isLocalBrokerHost(new URL(this.options.url).hostname)?2500:8000;
      try{await Promise.race([this.client.publishAsync(record.topic,record.bytes,{qos:1,retain:false}),
        new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('publish timeout')),timeoutMs);})]);}catch{break;}finally{clearTimeout(timer);}
    }})();
    try{await this.syncing;}finally{this.syncing=undefined;}
  }
}
