import type { NguoiDung, VaiTro } from '../mock/types';
import { AUTH_MOCK } from '../mock/auth';
import { validateEmail, validatePassword } from './validation';
import { getSupabaseClient } from './supabase';
import { getApiBaseUrl } from '../services/apiClient';

export interface RegisterInput { name: string; email: string; phone: string; password: string }
export interface ResetRequest { expiresInMinutes: number; previewUrl?: string }
export interface AuthService {
  login(email: string, password: string): Promise<NguoiDung>;
  register(input: RegisterInput): Promise<NguoiDung | void>;
  requestReset(email: string): Promise<ResetRequest>;
  inspectToken(token: string): Promise<{ email: string }>;
  resetPassword(token: string, password: string): Promise<void>;
}
export class AuthError extends Error {
  field?: string;
  invalidateSession: boolean;
  constructor(message: string, field?: string, invalidateSession = false) {
    super(message); this.field = field; this.invalidateSession = invalidateSession;
  }
}
export const roleHome = (role: VaiTro) => role === 'dieu-phoi' ? '/admin' : role === 'khach-hang' ? '/kh/lo-hang' : '/tx/chuyen';
const normalize = (email: string) => email.trim().toLowerCase();

// In-memory development adapter. Credentials never enter browser storage.
export function createMockAuthService(options = { demo: false, delayMs: AUTH_MOCK.latencyMs, now: () => Date.now() }): AuthService {
  const users = AUTH_MOCK.users.map(user => ({ user, password: AUTH_MOCK.password }));
  const tokens = new Map<string, { email: string; expires: number }>();
  const pause = () => new Promise(resolve => setTimeout(resolve, options.delayMs));
  const inspect = (token: string) => {
    const record = tokens.get(token);
    if (!record || record.expires <= options.now()) throw new AuthError('Liên kết đã hết hạn hoặc đã được sử dụng.', 'token');
    return record;
  };
  return {
    async login(email, password) {
      await pause();
      const account = users.find(item => item.user.email === normalize(email) && item.password === password);
      if (!account) throw new AuthError('Email hoặc mật khẩu không chính xác.', 'password');
      return account.user;
    },
    async register(input) {
      await pause();
      const email = normalize(input.email);
      if (validateEmail(email) || validatePassword(input.password)) throw new AuthError('Thông tin đăng ký không hợp lệ.');
      if (users.some(item => item.user.email === email)) throw new AuthError('Email này đã được sử dụng.', 'email');
      users.push({ password: input.password, user: { id: crypto.randomUUID(), ten: input.name.trim(), email, soDienThoai: input.phone, vaiTro: 'khach-hang', nhanHienThi: 'Khách hàng' } });
    },
    async requestReset(email) {
      await pause();
      if (!users.some(item => item.user.email === normalize(email))) throw new AuthError('Email này chưa được đăng ký trong hệ thống.', 'email');
      const token = crypto.randomUUID();
      tokens.set(token, { email: normalize(email), expires: options.now() + AUTH_MOCK.resetLifetimeMs });
      return { expiresInMinutes: AUTH_MOCK.resetLifetimeMs / 60000, ...(options.demo ? { previewUrl: `/reset?token=${encodeURIComponent(token)}` } : {}) };
    },
    async inspectToken(token) { await pause(); return { email: inspect(token).email }; },
    async resetPassword(token, password) {
      await pause();
      const record = inspect(token);
      if (validatePassword(password)) throw new AuthError(validatePassword(password), 'password');
      const account = users.find(item => item.user.email === record.email)!;
      account.password = password;
      for (const [key, value] of tokens) if (value.email === record.email) tokens.delete(key);
    },
  };
}
interface MeProfile {
  id: string;
  version?: number;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role_code: string;
  status: string;
}

const roles = new Map<string, Pick<NguoiDung, 'vaiTro' | 'nhanHienThi'>>([
  ['admin', { vaiTro: 'dieu-phoi', nhanHienThi: 'Điều phối' }],
  ['customer', { vaiTro: 'khach-hang', nhanHienThi: 'Khách hàng' }],
  ['driver', { vaiTro: 'tai-xe', nhanHienThi: 'Tài xế' }],
]);

/** Tài xế chỉ được dùng trong ứng dụng di động (WebView ColdTrackAndroid) hoặc giao diện /mobile. */
export function isMobileAppClient(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return /ColdTrackAndroid/i.test(ua) || window.location.pathname.startsWith('/mobile');
}

export async function loadSessionUser(accessToken: string): Promise<NguoiDung> {
  const apiUrl = getApiBaseUrl();
  if (!apiUrl) throw new AuthError('Chưa cấu hình VITE_API_URL.');
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/api/v1/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new AuthError('Không thể kết nối máy chủ để lấy hồ sơ. Vui lòng thử lại.');
  }
  if (response.status === 403) {
    const body: unknown = await response.json().catch(() => null);
    if (body && typeof body === 'object' && 'error' in body && body.error && typeof body.error === 'object' &&
        'code' in body.error && body.error.code === 'ACCOUNT_PENDING') {
      throw new AuthError('Tài khoản đang chờ quản trị viên duyệt.', undefined, true);
    }
    throw new AuthError('Tài khoản chưa được kích hoạt hoặc đã bị tạm ngưng. Vui lòng liên hệ quản trị viên.', undefined, true);
  }
  if (response.status === 401) {
    throw new AuthError('Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại.', undefined, true);
  }
  if (!response.ok) throw new AuthError('Không thể tải hồ sơ tài khoản. Vui lòng thử lại.');
  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new AuthError('Máy chủ trả về hồ sơ không hợp lệ. Vui lòng kiểm tra kết nối tới API.');
  }
  const profile = data as Partial<MeProfile>;
  if (profile.status !== 'active') {
    throw new AuthError('Tài khoản chưa được kích hoạt hoặc đã bị tạm ngưng. Vui lòng liên hệ quản trị viên.', undefined, true);
  }
  if (profile.role_code === 'driver' && !isMobileAppClient()) {
    throw new AuthError('Tài khoản tài xế vui lòng dùng ứng dụng di động', undefined, true);
  }
  const role = roles.get(profile.role_code ?? '');
  if (!role || typeof profile.id !== 'string' || !profile.id) {
    throw new AuthError('Hồ sơ hoặc vai trò tài khoản chưa được hỗ trợ.', undefined, true);
  }
  const email = typeof profile.email === 'string' ? profile.email : '';
  return {
    id: profile.id,
    profileVersion: profile.version,
    ten: typeof profile.full_name === 'string' && profile.full_name.trim() ? profile.full_name : email || 'Người dùng',
    email,
    soDienThoai: typeof profile.phone === 'string' ? profile.phone : undefined,
    ...role,
  };
}

const DEMO_SESSION_KEY = 'coldtrack:demo-user';
const isDemoAuth = () => import.meta.env.VITE_DEMO === 'true';
const mockDemoAuth = createMockAuthService({ demo: true, delayMs: 0, now: () => Date.now() });

export async function restoreAuthSession(): Promise<NguoiDung | null> {
  if (isDemoAuth() && typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(DEMO_SESSION_KEY);
      return raw ? (JSON.parse(raw) as NguoiDung) : null;
    } catch {
      return null;
    }
  }
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw new AuthError('Không thể khôi phục phiên đăng nhập. Vui lòng đăng nhập lại.', undefined, true);
  return data.session ? loadSessionUser(data.session.access_token) : null;
}

export async function signOut(): Promise<void> {
  if (isDemoAuth() && typeof window !== 'undefined') {
    window.sessionStorage.removeItem(DEMO_SESSION_KEY);
    return;
  }
  const { error } = await getSupabaseClient().auth.signOut({ scope: 'local' });
  if (error) throw new AuthError('Không thể hoàn tất đăng xuất. Vui lòng thử lại.');
}

export const authService: AuthService = {
  async requestReset(email) {
    if (isDemoAuth()) return mockDemoAuth.requestReset(email);
    const normalized = normalize(email);
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/reset` : undefined;
    const { error } = await getSupabaseClient().auth.resetPasswordForEmail(normalized, redirectTo ? { redirectTo } : undefined);
    if (error) {
      if (error.status === 429) throw new AuthError('Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.');
      throw new AuthError('Không thể gửi email đặt lại mật khẩu. Vui lòng thử lại.');
    }
    return { expiresInMinutes: 60 };
  },
  async inspectToken(_token) {
    if (isDemoAuth()) return mockDemoAuth.inspectToken(_token);
    const { data, error } = await getSupabaseClient().auth.getSession();
    const email = data.session?.user?.email;
    if (error || !email) {
      throw new AuthError('Liên kết đã hết hạn hoặc đã được sử dụng.', 'token');
    }
    return { email };
  },
  async resetPassword(_token, password) {
    if (isDemoAuth()) return mockDemoAuth.resetPassword(_token, password);
    const validation = validatePassword(password);
    if (validation) throw new AuthError(validation, 'password');
    const { error } = await getSupabaseClient().auth.updateUser({ password });
    if (error) {
      if (error.code === 'weak_password') {
        throw new AuthError('Mật khẩu chưa đáp ứng yêu cầu bảo mật. Vui lòng chọn mật khẩu mạnh hơn.', 'password');
      }
      throw new AuthError('Không thể đặt lại mật khẩu. Liên kết có thể đã hết hạn.', 'token');
    }
  },
  async register(input) {
    if (isDemoAuth()) return mockDemoAuth.register(input);
    const { data, error } = await getSupabaseClient().auth.signUp({
      email: normalize(input.email),
      password: input.password,
      options: { data: { full_name: input.name.trim() } },
    });
    if (error) {
      if (error.code === 'user_already_exists' || error.code === 'email_exists') {
        throw new AuthError('Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.', 'email');
      }
      if (error.code === 'email_address_invalid' || error.code === 'validation_failed') {
        throw new AuthError('Email chưa hợp lệ. Vui lòng kiểm tra lại.', 'email');
      }
      if (error.code === 'weak_password') {
        throw new AuthError('Mật khẩu chưa đáp ứng yêu cầu bảo mật. Vui lòng chọn mật khẩu mạnh hơn.', 'password');
      }
      throw new AuthError(error.status === 429 ? 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.' : 'Không thể đăng ký tài khoản. Vui lòng kiểm tra kết nối và thử lại.');
    }
    if (data.session) return loadSessionUser(data.session.access_token);
  },
  async login(email, password) {
    if (isDemoAuth()) {
      const user = await mockDemoAuth.login(email, password);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user));
      }
      return user;
    }
    const { data, error } = await getSupabaseClient().auth.signInWithPassword({ email: normalize(email), password });
    if (error) {
      if (error.code === 'invalid_credentials') throw new AuthError('Email hoặc mật khẩu không chính xác.', 'password');
      if (error.code === 'email_not_confirmed') throw new AuthError('Vui lòng xác nhận email trước khi đăng nhập.', 'email');
      throw new AuthError(error.status === 429 ? 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.' : 'Không thể đăng nhập. Vui lòng kiểm tra kết nối và thử lại.');
    }
    if (!data.session) throw new AuthError('Không thể tạo phiên đăng nhập. Vui lòng thử lại.');
    return loadSessionUser(data.session.access_token);
  },
};
