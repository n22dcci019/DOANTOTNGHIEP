import {describe,it,expect} from '@jest/globals';
import {toRealtimeSignal} from '../libs/realtime/signal.js';
const row={id:1,target_user_id:'12345678-1234-4123-8123-123456789012',source_table:'alerts',source_id:'12345678-1234-4123-8123-123456789013',event:'INSERT',created_at:'2026-12-03T00:00:00Z'};
describe('recipient signal adapter',()=>{
  it('exposes exactly source_table, event, source_id',()=>{expect(toRealtimeSignal(row)).toEqual({source_table:'alerts',event:'INSERT',source_id:row.source_id});});
  it('rejects business data instead of silently stripping it',()=>{expect(()=>toRealtimeSignal({...row,gps:{lat:10,lng:106}})).toThrow();expect(()=>toRealtimeSignal({...row,payload:{email:'private'}})).toThrow();});
  it('rejects unexpected sources, operations and malformed IDs',()=>{expect(()=>toRealtimeSignal({...row,source_table:'telemetry_readings'})).toThrow();expect(()=>toRealtimeSignal({...row,event:'DELETE'})).toThrow();expect(()=>toRealtimeSignal({...row,source_id:'invalid'})).toThrow();});
});
