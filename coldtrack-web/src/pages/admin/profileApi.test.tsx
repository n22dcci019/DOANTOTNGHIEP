// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { AdminProvider } from '../../services/AdminContext';
import { createAdminApiService } from '../../services/adminApiService';
import { SettingsPage } from './SettingsPage';

const profiles = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  abortSignal: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
}));

vi.mock('../../auth/supabase', () => ({
  getSupabaseClient: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: 'test-session' } } }) },
    from: (table: string) => table === 'profiles' ? profiles : undefined,
  }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each(['versioned', 'legacy'])('sends one PATCH per save and keeps conflicts for review with %s /me', async mode => {
  const base = 'http://api.example.invalid';
  vi.stubEnv('VITE_API_URL', base);
  const account = {
    id: 'admin', full_name: 'Quản trị', email: 'admin@example.test', phone: '0901234567',
    role_code: 'admin', status: 'active', version: 7,
  };
  const versions: number[] = [];
  profiles.maybeSingle.mockImplementation(async () => ({ data: { ...account }, error: null }));
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    if (url !== base + '/api/v1/me') return Response.json([]);
    if (options.method === 'PATCH') {
      const body = JSON.parse(String(options.body));
      versions.push(body.version);
      if (body.version !== account.version) {
        return Response.json({
          error: { code: 'VERSION_CONFLICT', details: { current_version: account.version } },
        }, { status: 409 });
      }
      account.full_name = body.full_name;
      account.version++;
    }
    return Response.json(mode === 'legacy' ? { ...account, version: undefined } : account);
  });

  render(
    <MemoryRouter initialEntries={['/admin/cai-dat?tab=account']}>
      <AdminProvider service={createAdminApiService()}>
        <SettingsPage />
      </AdminProvider>
    </MemoryRouter>,
  );
  const name = await screen.findByLabelText('Họ và tên');
  if (mode === 'legacy') expect(profiles.eq).toHaveBeenCalledWith('id', account.id);
  else expect(profiles.eq).not.toHaveBeenCalled();
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' });
  const success = 'Thông tin tài khoản đã được cập nhật thành công!';
  for (const value of ['Lần một', 'Lần hai']) {
    fireEvent.change(name, { target: { value } });
    fireEvent.click(save);
    await screen.findByText(success);
    expect(account.full_name).toBe(value);
  }
  expect(versions).toEqual([7, 8]);

  fireEvent.change(name, { target: { value: 'Bản đang sửa' } });
  account.full_name = 'Đổi từ phiên khác';
  account.version++;
  fireEvent.click(save);
  await screen.findByText(/đã được cập nhật bởi phiên khác/);
  expect(versions).toEqual([7, 8, 9]);
  expect(account.full_name).toBe('Đổi từ phiên khác');
  expect(screen.getByDisplayValue('Bản đang sửa')).toBe(name);
  expect(screen.queryByText(success)).toBeNull();
});
