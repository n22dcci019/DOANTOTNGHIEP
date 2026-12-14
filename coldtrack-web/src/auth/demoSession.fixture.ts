import { afterEach, vi } from 'vitest';
import type { NguoiDung } from '../mock/types';

const sessionKey = 'coldtrack:demo-user';

export function demoSession(user?: NguoiDung) {
  vi.stubEnv('VITE_DEMO', 'true');
  if (user) sessionStorage.setItem(sessionKey, JSON.stringify(user));
}

afterEach(() => {
  sessionStorage.removeItem(sessionKey);
  vi.unstubAllEnvs();
});
