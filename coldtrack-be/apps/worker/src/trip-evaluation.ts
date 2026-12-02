import pg from 'pg';
import { evaluateLockedTrip } from '../../../libs/trip-evaluation.js';

export class TripEvaluation {
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private stopping = false;
  constructor(private readonly pool: pg.Pool,
    private readonly log: (record: Record<string, unknown>) => void = record => console.log(JSON.stringify(record))) {}

  start() {
    if (this.timer || this.stopping) return;
    const run = () => {
      if (this.running || this.stopping) return;
      this.running = this.tick().catch((error: unknown) => this.log({ event: 'trip_evaluation_tick_failed',
        code: typeof error === 'object' && error !== null && 'code' in error ? error.code : 'unknown' }))
        .finally(() => { this.running = undefined; });
    };
    run(); this.timer = setInterval(run, 60000);
  }
  async stop() { this.stopping = true; clearInterval(this.timer); await this.running; }

  async tick() {
    const startedAt = new Date().toISOString(); let count = 0;
    const db = await this.pool.connect();
    try {
      // Lock and recheck eligibility in the same statement. A completed final
      // evaluation is left alone; pending evaluations may accept late backfill.
      await db.query('begin'); await db.query('set local role service_role');
      const { rows } = await db.query<{ id: string; result: string | null }>(`select id,result from public.trips
        where status='completed' and (result is null or result='pending_evaluation')
        order by id for no key update`);
      for (const trip of rows) {
        await evaluateLockedTrip(<R>(text: string, values: unknown[]) => db.query<R & pg.QueryResultRow>(text, values), trip.id, trip.result, null); count++;
      }
      await db.query('commit'); this.log({ event: 'trip_evaluation_tick', trips: count, started_at: startedAt });
    } catch (error) { await db.query('rollback'); throw error; }
    finally { db.release(); }
  }
}
