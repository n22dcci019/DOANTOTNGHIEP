import 'reflect-metadata';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';

const createRemoteJWKSet = jest.fn((_url: URL, _options: unknown) => () => undefined);
const jwtVerify = jest.fn(async (_token: string, _key: unknown, _options: unknown) => ({
  payload: {}, protectedHeader: {},
}));

// Observe verification options without fetching keys, using real tokens or signing keys.
jest.unstable_mockModule('jose', () => ({
  createRemoteJWKSet, jwtVerify, customFetch: Symbol('customFetch'),
}));
const { JwtVerifier } = await import('../libs/api/jwt-verifier.js');

const internalUrl = 'http://jwks.example.invalid:54321';
const publicIssuer = 'http://issuer.example.invalid:54321/auth/v1';

async function verifyOptions(values: Record<string, string> = {}) {
  const verifier = new JwtVerifier(new ConfigService({ SUPABASE_URL: internalUrl, ...values }));
  await verifier.verify('not-a-real-token');
  return jwtVerify.mock.calls[0]?.[2];
}

beforeEach(() => { jest.clearAllMocks(); });

describe('JWT issuer selection (no external services)', () => {
  it('uses the trimmed explicit issuer while JWKS stays on the internal Supabase URL', async () => {
    expect(await verifyOptions({ SUPABASE_JWT_ISSUER: `  ${publicIssuer}  ` })).toEqual({
      algorithms: ['ES256', 'HS256'], issuer: publicIssuer, audience: 'authenticated',
      requiredClaims: ['sub', 'exp', 'aud', 'iss'],
    });
    expect(createRemoteJWKSet.mock.calls[0]?.[0].href).toBe(`${internalUrl}/auth/v1/.well-known/jwks.json`);
  });

  it('preserves the original issuer when the override is absent', async () => {
    expect(await verifyOptions()).toMatchObject({ issuer: `${internalUrl}/auth/v1` });
  });

  it.each(['/', '///'])('removes trailing URL slashes (%s) in the default issuer and JWKS URL', async suffix => {
    expect(await verifyOptions({ SUPABASE_URL: internalUrl + suffix })).toMatchObject({
      issuer: `${internalUrl}/auth/v1`,
    });
    expect(createRemoteJWKSet.mock.calls[0]?.[0].href).toBe(`${internalUrl}/auth/v1/.well-known/jwks.json`);
  });

  it.each(['', ' \t '])('falls back to the original issuer for an empty override (%j)', async issuer => {
    expect(await verifyOptions({ SUPABASE_JWT_ISSUER: issuer })).toMatchObject({
      issuer: `${internalUrl}/auth/v1`,
    });
  });
});
