import pg from 'pg';
import { validateEnvironment } from '../../../libs/config/environment.js';
import { Publisher, publisherTransport } from './publisher.js';
import { AlertEngine } from './alert-engine.js';
import { Rollup } from './rollup.js';

const env = validateEnvironment(process.env);
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 4, connectionTimeoutMillis: 2000 });
pool.on('error', () => console.warn('publisher: DB disconnected'));
const publisher = new Publisher(pool, publisherTransport(process.env));
publisher.start();
const engine = new AlertEngine(pool);
engine.start();
const rollup = new Rollup(pool);
rollup.start();
const shutdown = async () => { await Promise.all([publisher.stop(),engine.stop(),rollup.stop()]); await pool.end(); };
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());
