import { describe, expect, it, jest } from '@jest/globals';

const enableCors = jest.fn();
let origins: string | undefined;
const app = {
  enableCors,
  enableShutdownHooks: jest.fn(),
  get: () => ({ get: () => origins, getOrThrow: () => 3000 }),
  listen: async () => undefined,
};

// Isolate entrypoint wiring: no Nest app, listener, database or Supabase is started.
jest.unstable_mockModule('../apps/api/src/app.js', () => ({ createApi: async () => app }));

async function corsFromEntrypoint(value?: string) {
  jest.resetModules();
  enableCors.mockClear();
  origins = value;
  await import('../apps/api/src/main.js');
  expect(enableCors).toHaveBeenCalledTimes(1);
  return enableCors.mock.calls[0]?.[0];
}

const headers = ['Authorization', 'Content-Type', 'Idempotency-Key'];

describe('API entrypoint CORS configuration (no external services)', () => {
  it('allows the default frontend and required request headers without cookie credentials', async () => {
    expect(await corsFromEntrypoint()).toEqual({
      origin: ['http://localhost:5173'], allowedHeaders: headers, credentials: false,
    });
  });

  it('trims a comma-separated allowlist and removes empty entries', async () => {
    expect(await corsFromEntrypoint(' http://localhost:5173, , http://127.0.0.1:5173 , ')).toEqual({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'], allowedHeaders: headers, credentials: false,
    });
  });

  it('uses the frontend default when the environment value is blank', async () => {
    expect(await corsFromEntrypoint('   ')).toEqual({
      origin: ['http://localhost:5173'], allowedHeaders: headers, credentials: false,
    });
  });
});
