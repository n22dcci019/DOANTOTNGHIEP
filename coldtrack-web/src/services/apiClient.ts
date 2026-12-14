import { getSupabaseClient } from '../auth/supabase';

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
  return import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ?? '';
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

function errorMessageFor(status: number, code?: string): string {
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (status === 403) return 'Tài khoản hiện tại không có quyền thực hiện thao tác này.';
  if (status === 404) return 'Không tìm thấy dữ liệu yêu cầu.';
  if (code === 'VERSION_CONFLICT') return 'Dữ liệu đã được cập nhật bởi phiên khác. Vui lòng tải lại và thử lại.';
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

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal ?? AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError('Không thể kết nối tới máy chủ API. Vui lòng thử lại.', 0);
  }

  const raw: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const errObj =
      raw && typeof raw === 'object' && 'error' in raw && raw.error && typeof raw.error === 'object'
        ? (raw.error as { code?: string; details?: Record<string, unknown> })
        : undefined;
    throw new ApiRequestError(
      errorMessageFor(response.status, errObj?.code),
      response.status,
      errObj?.code,
      errObj?.details,
    );
  }
  return raw as T;
}

export interface ApiMeResponse {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  role_code: string;
  status: string;
}

export async function updateMyProfileApi(input: {
  full_name?: string;
  phone?: string;
  email?: string;
}): Promise<void> {
  const payload: Record<string, unknown> = {};
  if (input.full_name !== undefined && input.full_name.trim()) payload.full_name = input.full_name.trim();
  if (input.phone !== undefined && input.phone.trim()) payload.phone = input.phone.replace(/\s/g, '');
  if (input.email !== undefined && input.email.trim()) payload.email = input.email.trim().toLowerCase();

  try {
    await apiRequest('/api/v1/me', {
      method: 'PATCH',
      body: { ...payload, version: 1 },
    });
  } catch (error) {
    if (
      error instanceof ApiRequestError &&
      error.code === 'VERSION_CONFLICT' &&
      typeof error.details?.current_version === 'number'
    ) {
      await apiRequest('/api/v1/me', {
        method: 'PATCH',
        body: { ...payload, version: error.details.current_version },
      });
      return;
    }
    throw error;
  }
}
