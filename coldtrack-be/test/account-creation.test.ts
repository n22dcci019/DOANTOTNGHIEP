import 'reflect-metadata';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { Database } from '../libs/database/database.module.js';

let row: Record<string, string> | undefined;
const query = {
  innerJoin: () => query, select: () => query, where: () => query,
  executeTakeFirst: async () => row,
};
const tx = { selectFrom: () => query };
// No DB connection or Auth request is made by these unit tests.
jest.unstable_mockModule('../libs/api/auth.js', () => ({
  asService: async (_db: unknown, run: (connection: typeof tx) => Promise<unknown>) => run(tx),
}));
const { AccountsService } = await import('../apps/api/src/accounts/accounts.service.js');
const createUser = jest.fn<(...args: unknown[]) => Promise<{
  data: { user: { id: string; email: string } | null }; error: { code: string } | null;
}>>();
const body = { email: 'account@example.invalid', full_name: 'Test user', password: randomUUID(), role: 'driver' };
const service = new AccountsService({} as Database, new ConfigService());
Object.assign(service, { authClient: { auth: { admin: { createUser } } } });
const create = (actorRole: string, input = body) => (service as typeof service & {
  createAccount(actorRole: string, input: typeof body): Promise<{ id: string; email: string; role: string }>;
}).createAccount(actorRole, input);

beforeEach(() => {
  createUser.mockReset();
  row = { id: randomUUID(), code: 'driver' };
  createUser.mockResolvedValue({ data: { user: { id: 'created-user', email: body.email } }, error: null });
});

describe('admin account creation without external services', () => {
  it.each(['customer', 'driver'])('rejects a %s before calling Auth', async role => {
    await expect(create(role)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(createUser).not.toHaveBeenCalled();
  });
  it.each(['admin', 'customer', 'unknown'])('rejects disallowed role %s before calling Auth', async role => {
    row = role === 'unknown' ? undefined : { id: randomUUID(), code: role };
    await expect(create('admin', { ...body, role })).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(createUser).not.toHaveBeenCalled();
  });
  it('sets trusted role metadata and returns only the public account fields', async () => {
    await expect(create('admin')).resolves.toEqual({ id: 'created-user', email: body.email, role: 'driver' });
    const sent = createUser.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.email_confirm).toBe(true);
    expect(sent.app_metadata).toEqual({ coldtrack_role: 'driver' });
    expect(sent.user_metadata).toEqual({ full_name: 'Test user' });
  });
  it.each(['email_exists', 'user_already_exists'])('returns a clear conflict for %s', async code => {
    createUser.mockResolvedValue({ data: { user: null }, error: { code } });
    await expect(create('admin')).rejects.toMatchObject({ code: 'EMAIL_ALREADY_EXISTS' });
  });
  it('does not expose upstream Auth errors', async () => {
    createUser.mockRejectedValue(new Error('upstream diagnostic'));
    await expect(create('admin')).rejects.toMatchObject({ code: 'INTERNAL' });
  });
  it('reports pending separately when loading the current profile', async () => {
    row = { id: 'pending-user', status: 'pending', role_code: 'driver' };
    await expect(service.getMe('pending-user')).rejects.toMatchObject({ code: 'ACCOUNT_PENDING' });
  });
});
