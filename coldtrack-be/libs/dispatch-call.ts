export const liveDevice = 'CT-001';
export const escalationTopic = 'alerts.dispatch';
export const manualCallTopic = 'devices.dispatch_call';
export const commandTtlSeconds = 30;
// Firmware can dial up to the deadline, then holds the modem for at most 60 s.
export const callWindowSeconds = commandTtlSeconds + 60;

const ongoing = new Set(['dialing', 'ringing', 'connected']);
const finished = new Set([
  'ended', 'disconnected', 'no_answer', 'busy', 'ring_timeout', 'cancelled',
  'failed', 'storage_error', 'interrupted', 'expired', 'hangup_unconfirmed',
]);

export function dispatchStatus(call: {
  call_id: string;
  status: string;
  attempts: number;
  last_error: string | null;
  age: number;
  report: string | null;
}) {
  const { call_id, status, attempts, age, report } = call;
  if (report && finished.has(report)) return { call_id, state: report, active: false };
  if (age >= callWindowSeconds) return { call_id, state: 'unconfirmed', active: false };
  if (report && ongoing.has(report)) return { call_id, state: report, active: true };
  if (status === 'published') return { call_id, state: 'sent', active: true };
  if (status === 'failed' || age >= commandTtlSeconds) {
    // A lost PUBACK can hide a successful delivery. Wait for the modem's report.
    if (attempts > 0) return { call_id, state: 'unconfirmed', active: true };
    const state = call.last_error === 'blocked_offline' ? 'offline' : 'expired';
    return { call_id, state, active: false };
  }
  return { call_id, state: 'queued', active: true };
}
