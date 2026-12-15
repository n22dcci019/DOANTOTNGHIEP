import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { serviceBase } from '../services/serviceBase';

const TAB_STORAGE_KEY = 'coldtrack:supabase-auth';

let client: SupabaseClient | undefined;

export function createTabStorageKey(): string {
  const suffix =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `coldtrack-auth-tab-${suffix}`;
}

export function createTabSessionStorage(storageKey: string) {
  const mapKey = (key: string) =>
    key.startsWith(storageKey) ? `${TAB_STORAGE_KEY}${key.slice(storageKey.length)}` : key;

  const isAppMode =
    typeof window !== 'undefined' &&
    (window.navigator.userAgent.includes('ColdTrackAndroid') ||
      Boolean(window.matchMedia?.('(display-mode: standalone)').matches));

  const getStore = () => (isAppMode ? window.localStorage : window.sessionStorage);

  return {
    getItem: (key: string) => getStore().getItem(mapKey(key)),
    setItem: (key: string, value: string) => {
      getStore().setItem(mapKey(key), value);
    },
    removeItem: (key: string) => {
      getStore().removeItem(mapKey(key));
    },
  };
}

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;
  const url = serviceBase(import.meta.env.VITE_SUPABASE_URL);
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    throw new Error('Chưa cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_PUBLISHABLE_KEY.');
  }
  const storageKey = createTabStorageKey();
  client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey,
      ...(typeof window !== 'undefined' ? { storage: createTabSessionStorage(storageKey) } : {}),
    },
  });
  return client;
}
