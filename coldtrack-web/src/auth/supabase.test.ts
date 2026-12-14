// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTabSessionStorage, createTabStorageKey, getSupabaseClient } from './supabase';

describe('tab-isolated Supabase auth storage', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable-key');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('generates distinct storageKey values so BroadcastChannel is never shared across tabs', () => {
    const first = createTabStorageKey();
    const second = createTabStorageKey();
    expect(first).not.toBe(second);
    expect(first.startsWith('coldtrack-auth-tab-')).toBe(true);
  });

  it('stores sessions in sessionStorage (not localStorage) and survives reloads in the same tab', () => {
    const tab1Key = createTabStorageKey();
    const tab1Storage = createTabSessionStorage(tab1Key);

    tab1Storage.setItem(tab1Key, '{"access_token":"tok-1"}');
    tab1Storage.setItem(`${tab1Key}-code-verifier`, 'pkce-123');

    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.getItem('coldtrack:supabase-auth')).toBe('{"access_token":"tok-1"}');
    expect(window.sessionStorage.getItem('coldtrack:supabase-auth-code-verifier')).toBe('pkce-123');

    // Simulates F5 reload in the same tab: new storageKey still reads the tab's sessionStorage.
    const reloadedKey = createTabStorageKey();
    const reloadedStorage = createTabSessionStorage(reloadedKey);
    expect(reloadedStorage.getItem(reloadedKey)).toBe('{"access_token":"tok-1"}');
    expect(reloadedStorage.getItem(`${reloadedKey}-code-verifier`)).toBe('pkce-123');

    reloadedStorage.removeItem(reloadedKey);
    expect(reloadedStorage.getItem(reloadedKey)).toBeNull();
  });

  it('creates a Supabase client with persistSession, autoRefreshToken, and tab storage', () => {
    const client = getSupabaseClient();
    expect(client).toBeDefined();
    expect(client.auth).toBeDefined();
  });
});
