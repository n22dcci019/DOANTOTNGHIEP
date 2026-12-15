import { getSupabaseClient } from '../auth/supabase';
import { serviceBase } from './serviceBase';

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  details?: Record<string, unknown>;

  constructor(message: string, status: number, code?: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  if (import.meta.env.VITE_DEMO === 'true') return '';
  return serviceBase(import.meta.env.VITE_API_URL);
}

export async function getApiAccessToken(): Promise<string | null> {
  if (!getApiBaseUrl()) return null;
  try {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error || !data.session?.access_token) return null;
    return data.session.access_token;
  } catch {
    return null;
  }
}

export async function hasRealApiSession(): Promise<boolean> {
  return (await getApiAccessToken()) !== null;
}

function errorMessageFor(path: string, status: number, code?: string): string {
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (status === 403) return 'Tài khoản hiện tại không có quyền thực hiện thao tác này.';
  if (status === 404) return 'Không tìm thấy dữ liệu yêu cầu.';
  if (code === 'VERSION_CONFLICT') return 'Dữ liệu đã được cập nhật bởi phiên khác. Vui lòng tải lại và thử lại.';
  if (path === '/api/v1/me' && code === 'CONFLICT') return 'Email này đã được sử dụng cho tài khoản khác.';
  if (status === 409) return 'Dữ liệu bị xung đột hoặc đã được phân công cho chuyến khác.';
  if (status === 422) return 'Trạng thái hoặc điều kiện nghiệp vụ hiện tại không cho phép thao tác này.';
  if (status === 400) return 'Thông tin gửi lên chưa hợp lệ. Vui lòng kiểm tra lại.';
  return `Máy chủ trả về lỗi HTTP ${status}.`;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    signal?: AbortSignal;
    idempotent?: boolean;
  } = {},
): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) throw new ApiRequestError('Chưa cấu hình VITE_API_URL.', 0);
  const token = await getApiAccessToken();
  options.signal?.throwIfAborted();
  if (!token) throw new ApiRequestError('Phiên đăng nhập chưa sẵn sàng để gọi API.', 401);

  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.idempotent ?? (method === 'POST' || method === 'PATCH')) {
    headers['Idempotency-Key'] = crypto.randomUUID();
  }

  const timeout = AbortSignal.timeout(15000);
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError('Không thể kết nối tới máy chủ API. Vui lòng thử lại.', 0);
  }

  if (response.status === 204) return undefined as T;
  const raw: unknown = await response.json().catch(error => {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    if (response.ok) {
      throw new ApiRequestError('Phản hồi API không hợp lệ. Vui lòng kiểm tra kết nối tới backend.', response.status);
    }
    return null;
  });
  if (!response.ok) {
    const errObj =
      raw && typeof raw === 'object' && 'error' in raw && raw.error && typeof raw.error === 'object'
        ? (raw.error as { code?: string; details?: Record<string, unknown> })
        : undefined;
    throw new ApiRequestError(
      errorMessageFor(path, response.status, errObj?.code),
      response.status,
      errObj?.code,
      errObj?.details,
    );
  }
  return raw as T;
}

export interface ApiMeResponse {
  id: string;
  version?: number;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  role_code: string;
  status: string;
}

export async function updateMyProfileApi(input: {
  version: number | undefined;
  full_name?: string;
  phone?: string;
  email?: string;
}): Promise<void> {
  if (input.version === undefined || !Number.isSafeInteger(input.version) || input.version < 1) {
    throw new ApiRequestError('Chưa tải được phiên bản hồ sơ. Vui lòng tải lại trang và thử lại.', 0);
  }
  const payload: Record<string, unknown> = { version: input.version };
  if (input.full_name !== undefined && input.full_name.trim()) payload.full_name = input.full_name.trim();
  if (input.phone !== undefined && input.phone.trim()) payload.phone = input.phone.replace(/\s/g, '');
  if (input.email !== undefined && input.email.trim()) payload.email = input.email.trim().toLowerCase();

  await apiRequest('/api/v1/me', { method: 'PATCH', body: payload });
}
