import 'dotenv/config';
import pg from 'pg';
import { validateEnvironment } from '../../../libs/config/environment.js';
import { Publisher, publisherTransport } from './publisher.js';
import { AlertEngine } from './alert-engine.js';
import { Rollup } from './rollup.js';
import { TripEvaluation } from './trip-evaluation.js';

const env = validateEnvironment(process.env);
// Four jobs plus the publisher's separate durable attempt transaction.
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 5, connectionTimeoutMillis: 2000 });
pool.on('error', () => console.warn('publisher: DB disconnected'));
const publisher = new Publisher(pool, publisherTransport(process.env));
publisher.start();
const engine = new AlertEngine(pool);
engine.start();
const rollup = new Rollup(pool);
rollup.start();
const evaluation = new TripEvaluation(pool);
evaluation.start();
const shutdown = async () => { await Promise.all([publisher.stop(),engine.stop(),rollup.stop(),evaluation.stop()]); await pool.end(); };
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());
