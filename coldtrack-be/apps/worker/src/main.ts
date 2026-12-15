import 'dotenv/config';
import pg from 'pg';
import { validateEnvironment } from '../../../libs/config/environment.js';
import { Publisher, publisherTransport } from './publisher.js';
import { AlertEngine } from './alert-engine.js';
import { DispatchWorker } from './dispatch-worker.js';
import { Rollup } from './rollup.js';
import { TripEvaluation } from './trip-evaluation.js';

const env = validateEnvironment(process.env);
// Five jobs plus the publisher's separate durable attempt transaction.
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 6, connectionTimeoutMillis: 2000 });
pool.on('error', () => console.warn('publisher: DB disconnected'));
const transport = publisherTransport(process.env);
const publisher = new Publisher(pool, transport);
publisher.start();
const dispatch = new DispatchWorker(pool, transport);
dispatch.start();
const engine = new AlertEngine(pool);
engine.start();
const rollup = new Rollup(pool);
rollup.start();
const evaluation = new TripEvaluation(pool);
evaluation.start();
const shutdown = async () => {
  await Promise.all([publisher.stop(), engine.stop(), dispatch.stop(), rollup.stop(), evaluation.stop()]);
  await pool.end();
};
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());
