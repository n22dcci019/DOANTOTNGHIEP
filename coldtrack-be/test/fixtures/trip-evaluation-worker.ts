import pg from 'pg';
import { TripEvaluation } from '../../apps/worker/src/trip-evaluation.js';

// Runs the real evaluation worker against PostgreSQL, isolated from the other
// worker jobs so controlled rollup fixtures are not recomputed during these tests.
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
const worker = new TripEvaluation(pool);
if (process.argv.includes('--once')) {
  console.log(JSON.stringify({ event: 'evaluation_ready' }));
  try { await worker.tick(); } finally { await pool.end(); }
} else {
  worker.start();
  const stop = async () => { await worker.stop(); await pool.end(); };
  process.once('SIGTERM', () => void stop());
  process.once('SIGINT', () => void stop());
}
