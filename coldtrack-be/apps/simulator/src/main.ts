import 'dotenv/config';
import { Simulator } from './mqtt-client.js';
import { setTimeout as delay } from 'node:timers/promises';

const sim=new Simulator({device:process.env.DEVICE_CODE??'',username:process.env.MQTT_USERNAME||undefined,password:process.env.DEVICE_PASSWORD??'',
  url:process.env.MQTT_URL??'',caFile:process.env.MQTT_CA_FILE||undefined,directory:process.env.SIMULATOR_DATA_DIR??'simulator-data'});
let stopping=false;let retry=1000;let nextConnect=0;let nextSample=0;
const control=setInterval(()=>sim.tick(),100);
for(const signal of ['SIGINT','SIGTERM'] as const)process.once(signal,()=>{stopping=true;});
try{
  while(!stopping){
    sim.tick();
    if(!sim.connected&&Date.now()>=nextConnect){try{await sim.connect();retry=1000;}catch{nextConnect=Date.now()+retry;retry=Math.min(retry*2,30000);}}
    if(sim.clock.monotonic()>=nextSample){await sim.sample();nextSample=sim.clock.monotonic()+30000;}
    await delay(100);
  }
}finally{clearInterval(control);await sim.disconnect();}
