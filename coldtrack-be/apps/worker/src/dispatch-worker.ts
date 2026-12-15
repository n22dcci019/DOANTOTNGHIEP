import type { Pool, PoolClient } from 'pg';
import { manualCallTopic } from '../../../libs/dispatch-call.js';
import { REAL_DEVICE_HEARTBEAT_TIMEOUT_MS } from '../../../libs/device-connection.js';
import { publishCommand, type publisherTransport } from './publisher.js';
import {
  commandTtlSeconds, cooldownSeconds, dispatchDelay, escalationTopic, liveDevice, notify, type Episode,
} from './alert-notifications.js';

type Job = {
  id: string;
  payload: Episode & {
    stage: 'remind' | 'call';
    call_id: string;
    reserved_at?: string;
    sent?: boolean;
    cancel_attempts?: number;
  };
  attempts: number;
  due: Date;
  now: Date;
  active: boolean;
  online: boolean;
};
type Send = {
  id: string;
  cancelling: boolean;
  message: {
    device_code: string;
    expires_at: Date;
    payload: { type: string; schema_version: number; device_code: string; call_id: string;
      alert_id?: string; target_role: 'dispatcher'; issued_at: string; expires_at: string };
  };
};

const active = `a.status='open' and a.acknowledged_at is null and a.resolved_at is null
  and a.recovered_at is null and a.version::text=o.payload->>'version'
  and t.status='in_transit' and t.device_id=d.id and d.device_code=$2
  and not d.is_simulated and d.status='active'`;
const source = `from public.outbox_events o
  join public.alerts a on a.id=(o.payload->>'alert_id')::uuid
  join public.trips t on t.id=a.trip_id
  join public.devices d on d.id=a.device_id
  left join public.device_latest_state l on l.device_id=d.id`;

async function finish(db: PoolClient, id: string, reason: string | null) {
  await db.query(`update public.outbox_events set status=case when $2::text is null then 'published' else 'failed' end,
    published_at=case when $2::text is null then clock_timestamp() end, last_error=$2 where id=$1`, [id, reason]);
}

async function coolingDown(db: PoolClient, job: Job) {
  // Only dispatch can receive a call. The alert row lock serializes reservations
  // across episodes, including a recurrence after a recovery or a worker crash.
  const recent = await db.query(`select 1 from public.outbox_events
    where topic=$1 and payload->>'alert_id'=$2 and id<>$3
      and (payload->>'reserved_at')::timestamptz > clock_timestamp() - $4 * interval '1 second'
    limit 1`, [escalationTopic, job.payload.alert_id, job.id, cooldownSeconds]);
  return recent.rows.length > 0;
}

type Call = Pick<Job, 'id' | 'now' | 'due'> & { payload: { call_id: string; alert_id?: string } };

function command(job: Call, cancelling: boolean): Send {
  const issued = cancelling ? job.now : job.due;
  const expires = new Date(issued.getTime() + commandTtlSeconds * 1000);
  return {
    id: job.id, cancelling,
    message: {
      device_code: liveDevice, expires_at: expires,
      payload: {
        schema_version: 1, device_code: liveDevice, target_role: 'dispatcher',
        type: cancelling ? 'cancel_voice_call' : 'start_voice_call',
        call_id: job.payload.call_id,
        ...(job.payload.alert_id ? { alert_id: job.payload.alert_id } : {}),
        issued_at: issued.toISOString(), expires_at: expires.toISOString(),
      },
    },
  };
}

async function advance(db: PoolClient, job: Job): Promise<Send | undefined> {
  const { payload, id, attempts } = job;
  const age = job.now.getTime() - job.due.getTime();
  if (!job.active) {
    if (attempts === 0 || age >= 90000) {
      await finish(db, id, 'stopped');
      return;
    }
    const tries = payload.cancel_attempts ?? 0;
    if (tries >= 3) {
      await finish(db, id, 'cancel_unconfirmed');
      return;
    }
    await db.query(`update public.outbox_events set available_at=clock_timestamp()+interval '5 seconds',
      payload=payload || jsonb_build_object('cancel_attempts',$2::int) where id=$1`, [id, tries + 1]);
    return command(job, true);
  }

  if (payload.stage === 'remind') {
    // After downtime, never call immediately without giving the driver time to ACK.
    if (age >= dispatchDelay * 1000) {
      await finish(db, id, 'expired');
      return;
    }
    const { alert_id, version, rule, critical } = payload;
    await notify(db, { alert_id, version, rule, critical }, true);
    await db.query(`with deadline as (select clock_timestamp() + $2 * interval '1 second' as due)
      update public.outbox_events set
      payload=payload || jsonb_build_object('stage','call','due',deadline.due),
      available_at=deadline.due from deadline where id=$1`, [id, dispatchDelay]);
    return;
  }

  if (age >= 90000) {
    await finish(db, id, payload.sent ? null : attempts ? 'publish_unconfirmed' : 'expired');
    return;
  }
  if (attempts === 0) {
    if (age >= commandTtlSeconds * 1000 || !job.online || await coolingDown(db, job)) {
      await finish(db, id, age >= commandTtlSeconds * 1000 ? 'expired' : !job.online ? 'blocked_offline' : 'cooldown');
      return;
    }
  }
  // Keep a short watch after publishing so an ACK, end of trip or recovery
  // can still hang up a call, even when a previous PUBACK was lost.
  await db.query(`update public.outbox_events set available_at=clock_timestamp()+interval '1 second' where id=$1`, [id]);
  if (payload.sent || !job.online || attempts >= 3 || age < attempts * 10000 ||
      age >= commandTtlSeconds * 1000) return;
  await db.query(`update public.outbox_events set attempts=attempts+1,
    payload=payload || jsonb_build_object('reserved_at',coalesce(payload->>'reserved_at',clock_timestamp()::text))
    where id=$1`, [id]);
  return command(job, false);
}

const manualSource = `from public.outbox_events o
  join public.devices d on d.id=(o.payload->>'device_id')::uuid
  left join public.device_latest_state l on l.device_id=d.id`;
const ready = `d.device_code=$2 and not d.is_simulated and d.status='active'
  and l.connection_state='online' and greatest(l.last_received_at,l.updated_at) >=
  clock_timestamp() - $3 * interval '1 millisecond'`;

async function reserveManual(db: PoolClient): Promise<Send | undefined> {
  const job = (await db.query<Call & { online: boolean; attempts: number }>(`
    select o.id,o.payload,o.attempts,o.created_at as due,clock_timestamp() as now,(${ready}) as online
    ${manualSource}
    where o.topic=$1 and o.status='pending' and o.available_at<=clock_timestamp()
    order by o.available_at,o.id limit 1 for update of o skip locked`,
  [manualCallTopic, liveDevice, REAL_DEVICE_HEARTBEAT_TIMEOUT_MS])).rows[0];
  if (!job) return;
  const send = command(job, false);
  if (!job.online || job.attempts >= 3 || job.now >= send.message.expires_at) {
    const reason = job.attempts ? 'publish_unconfirmed' : job.online ? 'expired' : 'blocked_offline';
    await finish(db, job.id, reason);
    return;
  }
  // A lost broker acknowledgement retries the same call ID and original deadline.
  await db.query(`update public.outbox_events set attempts=attempts+1,
    available_at=clock_timestamp()+interval '10 seconds' where id=$1`, [job.id]);
  return send;
}

export class DispatchWorker {
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;

  constructor(private readonly pool: Pool, private readonly transport: ReturnType<typeof publisherTransport>) {}

  start() {
    if (this.timer) return;
    const run = () => {
      if (this.running) return;
      this.running = this.tick()
        .catch((error: unknown) => console.error('dispatch tick failed', (error as { code?: string })?.code ?? 'unknown'))
        .finally(() => { this.running = undefined; });
    };
    this.timer = setInterval(run, 1000);
    run();
  }

  async stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.running;
  }

  private async reserve() {
    const db = await this.pool.connect();
    try {
      await db.query('begin');
      await db.query('set local role service_role');
      const jobs = await db.query<Job>(`select o.id,o.payload,o.attempts,clock_timestamp() as now,
        coalesce((o.payload->>'due')::timestamptz,o.available_at) as due,
        (${active}) as active, l.connection_state='online' as online
        ${source}
        where o.topic=$1 and o.status='pending' and o.available_at<=clock_timestamp()
        order by o.available_at,o.id limit 12 for update of a,o skip locked`, [escalationTopic, liveDevice]);
      const sends: Send[] = [];
      for (const job of jobs.rows) {
        const send = await advance(db, job);
        if (send) sends.push(send);
      }
      const manual = await reserveManual(db);
      if (manual) sends.push(manual);
      await db.query('commit');
      return sends;
    } catch (error) {
      await db.query('rollback');
      throw error;
    } finally { db.release(); }
  }

  private async transmit(send: Send) {
    const { id, cancelling, message } = send;
    const manual = !message.payload.alert_id;
    const db = await this.pool.connect();
    try {
      await db.query('begin');
      await db.query('set local role service_role');
      await publishCommand(this.transport, message, async () => {
        if (manual) {
          const check = await db.query(`select 1 ${manualSource}
            where o.id=$1 and o.topic=$4 and o.status='pending' and ${ready} for update of o`,
          [id, liveDevice, REAL_DEVICE_HEARTBEAT_TIMEOUT_MS, manualCallTopic]);
          return check.rowCount === 1;
        }
        // Re-read after the TLS handshake. ACK may have arrived during connect.
        const check = await db.query(`select 1 ${source} where o.id=$1 and o.status='pending'
          and d.device_code=$2 and not d.is_simulated and o.topic=$3
          and ($4::boolean or ((${active}) and l.connection_state='online'
            and not (o.payload ? 'sent'))) for update of a,o`, [id, liveDevice, escalationTopic, cancelling]);
        return check.rowCount === 1;
      });
      if (manual) await finish(db, id, null);
      else if (cancelling) await finish(db, id, 'cancel_requested');
      else await db.query(`update public.outbox_events set payload=payload || '{"sent":true}'::jsonb where id=$1`, [id]);
      await db.query('commit');
      console.info('dispatch MQTT published', message.payload.type, message.payload.call_id);
    } catch (error) {
      await db.query('rollback');
      console.warn('dispatch publish incomplete', id, (error as { code?: string })?.code ?? 'unconfirmed');
    } finally { db.release(); }
  }

  async tick() {
    const sends = await this.reserve();
    for (const send of sends) await this.transmit(send);
  }
}
