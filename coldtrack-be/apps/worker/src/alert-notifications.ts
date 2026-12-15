import type { PoolClient } from 'pg';
import { escalationTopic, liveDevice } from '../../../libs/dispatch-call.js';

export { commandTtlSeconds, escalationTopic, liveDevice } from '../../../libs/dispatch-call.js';
export const reminderDelay = { critical: 120, normal: 180 };
export const dispatchDelay = 120;
export const cooldownSeconds = 600;

const labels = {
  temp_high: 'Nhiệt độ vượt ngưỡng trên',
  temp_low: 'Nhiệt độ dưới ngưỡng dưới',
  door_open: 'Cửa thùng xe đang mở',
  connection_lost: 'Mất tín hiệu cảm biến',
};
export type Rule = keyof typeof labels;
export type Episode = { alert_id: string; version: number; rule: Rule; critical: boolean };

export async function notify(db: PoolClient, episode: Episode, reminder: boolean) {
  const title = reminder ? 'Nhắc xác nhận cảnh báo' : 'Cảnh báo vận chuyển';
  const body = `${liveDevice} · ${episode.critical ? 'Nghiêm trọng · ' : ''}${labels[episode.rule]}`;
  await db.query(`
    insert into public.notifications(user_id,type,title,body,payload)
    select u.user_id,$1,$2,$3,$4::jsonb
    from public.alerts a
    join public.trips t on t.id=a.trip_id
    join public.account_access u on u.status='active'
    join public.roles r on r.id=u.role_id
    where a.id=$5 and a.version=$6 and a.status='open' and a.recovered_at is null
      and t.status='in_transit'
      and ((r.code='driver' and u.user_id=t.driver_id) or (r.code='admin' and not $7::boolean))`,
  [reminder ? 'alert.reminder' : 'alert.opened', title, body, JSON.stringify(episode),
    episode.alert_id, episode.version, reminder]);
}

// The alert and trip are already locked. Persist one deadline per episode in
// the same transaction as the opening notification, using the server clock.
export async function scheduleDispatch(db: PoolClient, episode: Episode) {
  const seconds = episode.critical ? reminderDelay.critical : reminderDelay.normal;
  const scheduled = await db.query(`
    with stamp as (select clock_timestamp() as t0)
    insert into public.outbox_events(topic, payload, created_at, available_at)
    select $1, $2::jsonb || jsonb_build_object('call_id',gen_random_uuid(),'stage','remind'),
      t0, t0 + $3 * interval '1 second'
    from public.alerts a cross join stamp
    where a.id=$4 and a.status='open' and a.recovered_at is null and a.version=$5`,
  [escalationTopic, JSON.stringify(episode), seconds, episode.alert_id, episode.version]);
  if (scheduled.rowCount) await notify(db, episode, false);
}

export async function shortenReminder(db: PoolClient, alertId: string, version: number) {
  await db.query(`
    update public.outbox_events
    set payload=payload || '{"critical":true}'::jsonb,
        available_at=least(available_at, created_at + $4 * interval '1 second')
    where topic=$1 and status='pending' and payload->>'alert_id'=$2
      and payload->>'version'=$3 and payload->>'stage'='remind'
      and payload->>'critical'='false'`, [escalationTopic, alertId, String(version), reminderDelay.critical]);
}
