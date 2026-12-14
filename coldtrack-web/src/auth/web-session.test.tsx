// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), onAuthStateChange: vi.fn(),
}));
vi.mock('./supabase', () => ({ getSupabaseClient: () => ({ auth }) }));

function Probe() {
  const { login, isAuthenticated, isLoading, authError } = useAuth();
  const [failure, setFailure] = useState('');
  return <>
    <button disabled={isLoading} onClick={() => { void login('driver@example.invalid', crypto.randomUUID()).catch(error => setFailure(error.message)); }}>Login</button>
    <output>{isAuthenticated ? 'authenticated' : 'anonymous'}</output>
    <p role="alert">{failure || authError}</p>
  </>;
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://api.example.invalid');
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  auth.signInWithPassword.mockResolvedValue({ data: { session: { access_token: 'unit-session' } }, error: null });
  auth.signOut.mockResolvedValue({ error: null });
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    id: 'driver-user', role_code: 'driver', status: 'active', full_name: 'Driver', phone: null, email: null,
  }), { status: 200 })));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('web refuses driver sessions without external services', () => {
  it('signs out a driver after password login and shows the mobile-app message', async () => {
    render(<AuthProvider><Probe /></AuthProvider>);
    const button = screen.getByRole('button', { name: 'Login' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Tài khoản tài xế vui lòng dùng ứng dụng di động'));
    expect(screen.getByRole('status').textContent).toBe('anonymous');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
  it('also signs out an existing driver session during restoration', async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: 'unit-session' } }, error: null });
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Tài khoản tài xế vui lòng dùng ứng dụng di động'));
    expect(screen.getByRole('status').textContent).toBe('anonymous');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
  it.each(['admin', 'customer'])('keeps an active %s session on the web', async role => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: 'unit-session' } }, error: null });
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      id: 'web-user', role_code: role, status: 'active', full_name: 'Web user', phone: null, email: null,
    }), { status: 200 }));
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('authenticated'));
    expect(auth.signOut).not.toHaveBeenCalled();
  });
  it('signs out a pending account with a Vietnamese approval notice', async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: 'unit-session' } }, error: null });
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ error: { code: 'ACCOUNT_PENDING' } }), { status: 403 }));
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Tài khoản đang chờ quản trị viên duyệt.'));
    expect(screen.getByRole('status').textContent).toBe('anonymous');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
