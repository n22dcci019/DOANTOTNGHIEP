import { randomUUID } from 'node:crypto';
import { connect } from 'mqtt';
import pg from 'pg';
import { resolveServiceMqttConfig } from '../../../libs/platform/mqtt-tls.js';

type Command = { id: string; command_id: string; device_id: string; device_code: string; status: string;
  type: string; config_version_id: string | null; expires_at: Date; payload: unknown };
type Event = { id: string; payload: { command_id?: string; device_id?: string } };
type Transport = {
  url: string;
  ca?: Buffer;
  servername?: string;
  username: string;
  password: string;
  protocolVersion?: 4 | 5;
  connectTimeout?: number;
  publishTimeout?: number;
};

// Each attempt owns a clean connection. A failed/expired attempt cannot remain
// in an MQTT reconnect queue and publish later, after its immutable deadline.
export async function publishCommand(
  transport: Transport,
  command: Pick<Command, 'device_code' | 'payload' | 'expires_at'>,
  stillValid?: () => Promise<boolean>,
) {
  const remaining = command.expires_at.getTime() - Date.now();
  if (remaining <= 0) throw new Error('expired');
  const client = connect(transport.url, {
    ...(transport.ca ? { ca: transport.ca } : {}),
    ...(transport.servername ? { servername: transport.servername } : {}),
    username: transport.username,
    password: transport.password,
    rejectUnauthorized: true,
    reconnectPeriod: 0,
    connectTimeout: Math.min(transport.connectTimeout ?? 1000, remaining),
    clientId: `publisher-${randomUUID()}`,
    clean: true,
    queueQoSZero: false,
    protocolVersion: transport.protocolVersion ?? 5,
  });
  try {
    await new Promise<void>((resolve, reject) => {
      let finished = false;
      const timer = setTimeout(() => done(new Error('publish_timeout')), Math.min(transport.publishTimeout ?? 2000, remaining));
      const done = (error?: Error | null) => {
        finished = true;
        clearTimeout(timer);
        if (error) reject(error);
        else resolve();
      };
      client.once('error', done);
      client.once('close', () => done(new Error('disconnected')));
      client.once('connect', async () => {
        try {
          if (stillValid && !await stillValid()) return done(new Error('cancelled'));
          if (finished || Date.now() >= command.expires_at.getTime()) return done(new Error('expired'));
          client.publish(`devices/${command.device_code}/commands`, JSON.stringify(command.payload),
            { qos: 1, retain: false }, error => done(error));
        } catch (error) {
          done(error instanceof Error ? error : new Error('publish_failed'));
        }
      });
    });
  } finally { await client.endAsync(true); }
}

export class Publisher {
  private stopping = false;
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;
  constructor(private readonly pool: pg.Pool, private readonly transport: Transport,
    private readonly log: (record: Record<string, unknown>) => void = record => console.log(JSON.stringify(record))) {}

  start() {
    if (this.timer) return;
    const tick = () => {
      if (this.running || this.stopping) return;
      this.running = this.tick().catch(() => this.log({ event: 'publisher_tick_failed' })).finally(() => { this.running = undefined; });
    };
    tick(); this.timer = setInterval(tick, 1000);
  }
  async stop() { this.stopping = true; clearInterval(this.timer); await this.running; }

  private async published(db: pg.PoolClient, event: Event, note: string | null = null) {
    await db.query("update public.outbox_events set status='published',published_at=clock_timestamp(),last_error=$2 where id=$1", [event.id, note]);
  }
  private async fail(db: pg.PoolClient, command: Command, reason: 'expired' | 'publish_failed') {
    await db.query(`update public.device_commands set status=$2,failure_reason=$3,updated_at=clock_timestamp()
      where id=$1 and status in ('queued','sent')`, [command.id, reason === 'expired' ? 'timed_out' : 'failed', reason]);
    if (command.type === 'set_target_range' && command.config_version_id) {
      await db.query(`update public.temperature_config_versions set status='failed',failure_reason=$2,updated_at=clock_timestamp()
        where id=$1 and status in ('approved','sent')`, [command.config_version_id, reason]);
    }
    // Never adjust trips.manual_off_issued_seconds. A late ACK in 3.1 is history
    // only after timed_out; it must not resurrect the command or configuration.
  }

  private async handle(db: pg.PoolClient, event: Event, expiryOnly: boolean) {
    const found = await db.query<Command>(`select c.*,d.device_code from public.device_commands c join public.devices d on d.id=c.device_id
      where c.command_id=$1 and c.device_id=$2`, [event.payload.command_id, event.payload.device_id]);
    const command = found.rows[0];
    if (!command) { await this.published(db, event, 'skip: missing command'); return; }
    // Same device-first order as the API. The outbox lock stays held across the
    // separate durable attempt transaction, so another process skips this event.
    // Exclude concurrent API device mutations without blocking the KEY SHARE
    // locks acquired by alert-state foreign keys across multiple devices.
    await db.query('select id from public.devices where id=$1 for no key update', [command.device_id]);
    const reserve = await this.pool.connect();
    let attempt: number; let next: Date | undefined; let newlyReserved = false;
    try {
      await reserve.query('begin');
      const current = (await reserve.query<Command>('select * from public.device_commands where id=$1 for update', [command.id])).rows[0];
      Object.assign(command, current);
      const clock = (await reserve.query<{ now: Date }>('select clock_timestamp() as now')).rows[0].now;
      const previous = (await reserve.query<{ n: number; first: Date | null }>(`select count(*)::int as n,min(sent_at) as first
        from public.device_command_attempts where command_id=$1`, [command.id])).rows[0];
      attempt = previous.n;
      if (!expiryOnly && ['queued', 'sent'].includes(command.status) && clock <= command.expires_at && command.status === 'queued' && attempt < 3) {
        next = previous.first ? new Date(previous.first.getTime() + attempt * 10000) : clock;
        if (clock >= next) {
          attempt++;
          await reserve.query('insert into public.device_command_attempts(command_id,attempt_no,sent_at) values($1,$2,clock_timestamp())', [command.id, attempt]);
          newlyReserved = true;
          next = undefined;
        }
      }
      await reserve.query('commit');
    } catch (error) { await reserve.query('rollback'); throw error; }
    finally { reserve.release(); }
    // Lock only AFTER the reservation commits; never publish an uncommitted attempt.
    await db.query('select id from public.device_commands where id=$1 for update', [command.id]);
    const expired = (await db.query<{ expired: boolean }>('select clock_timestamp()>expires_at as expired from public.device_commands where id=$1', [command.id])).rows[0].expired;
    const record = { command_id: command.command_id, device_id: command.device_id, attempt_no: attempt };
    if (!['queued','sent'].includes(command.status)) { await this.published(db, event, `skip: ${command.status}`); this.log({ ...record, event: 'skip' }); return; }
    if (expired) { await this.fail(db, command, 'expired'); await this.published(db, event, 'expired'); this.log({ ...record, event: 'expired' }); return; }
    if (expiryOnly) return;
    if (command.status === 'sent') { await this.published(db, event, 'skip: already sent'); return; }
    if (next) { await db.query('update public.outbox_events set available_at=$2 where id=$1', [event.id, next]); return; }
    // A reservation without a result after a crash still consumed one of 3 slots.
    if (!newlyReserved) { await this.fail(db, command, 'publish_failed'); await this.published(db, event, 'publish_failed'); return; }
    await db.query('update public.outbox_events set attempts=$2 where id=$1', [event.id, attempt]);
    this.log({ ...record, event: 'publish_attempt' });
    let success = false;
    try { await publishCommand(this.transport, command); success = true; } catch { /* Fixed result below; never log credentials or wire payload. */ }
    await db.query('update public.device_command_attempts set result=$3 where command_id=$1 and attempt_no=$2', [command.id, attempt, success ? 'published' : 'publish_failed']);
    if (success) {
      await db.query("update public.device_commands set status='sent',updated_at=clock_timestamp() where id=$1 and status='queued'", [command.id]);
      if (command.config_version_id) await db.query("update public.temperature_config_versions set status='sent',updated_at=clock_timestamp() where id=$1 and status='approved'", [command.config_version_id]);
      await this.published(db, event);
    } else if (Date.now() > command.expires_at.getTime()) {
      await this.fail(db, command, 'expired'); await this.published(db, event, 'expired');
    } else if (attempt >= 3) {
      await this.fail(db, command, 'publish_failed'); await this.published(db, event, 'publish_failed');
    } else {
      await db.query(`update public.outbox_events set last_error='publish_failed',available_at=
        (select min(sent_at) from public.device_command_attempts where command_id=$2)+$3*interval '10 seconds' where id=$1`, [event.id, command.id, attempt]);
    }
    this.log({ ...record, event: success ? 'published' : 'publish_failed' });
  }

  async tick() {
    for (const expiryOnly of [false, true]) {
      const db = await this.pool.connect();
      try {
        await db.query('begin');
        const events = await db.query<Event>(expiryOnly
          ? `select o.id,o.payload from public.outbox_events o where o.topic='device_command.enqueued'
              and exists(select 1 from public.device_commands c where c.command_id::text=o.payload->>'command_id'
                and c.status in ('queued','sent') and c.expires_at<clock_timestamp())
              order by o.id limit 20 for update of o skip locked`
          : `select id,payload from public.outbox_events where topic='device_command.enqueued' and status='pending'
              and available_at<=clock_timestamp() order by id limit 20 for update skip locked`);
        const seen = new Set<string | undefined>();
        for (const event of events.rows) {
          if (seen.has(event.payload.command_id)) continue;
          seen.add(event.payload.command_id);
          await this.handle(db, event, expiryOnly);
        }
        await db.query('commit');
      } catch (error) { await db.query('rollback'); throw error; }
      finally { db.release(); }
    }
  }
}

export function publisherTransport(env: NodeJS.ProcessEnv): Transport {
  const resolved = resolveServiceMqttConfig('publisher', env);
  return {
    url: resolved.url,
    ...(resolved.ca ? { ca: resolved.ca } : {}),
    ...(resolved.servername ? { servername: resolved.servername } : {}),
    username: resolved.username,
    password: resolved.password,
    protocolVersion: resolved.protocolVersion,
    connectTimeout: resolved.connectTimeoutMs,
    publishTimeout: resolved.publishTimeoutMs,
  };
}
