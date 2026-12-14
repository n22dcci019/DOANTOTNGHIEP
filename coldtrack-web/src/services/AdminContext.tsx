import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { adminService } from './adminService';
import { createAdminApiService } from './adminApiService';
import { getApiBaseUrl } from './apiClient';
import type { AdminData, AdminService, DemoState } from './adminTypes';

const LIVE_POLL_INTERVAL_MS = 10_000;

interface AdminContextValue {
  data: AdminData | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  service: AdminService;
  demoState: (state: DemoState) => void;
}
const AdminContext = createContext<AdminContextValue | null>(null);
const defaultAdminService: AdminService =
  import.meta.env.VITE_DEMO !== 'true' && getApiBaseUrl() ? createAdminApiService() : adminService;

export function AdminProvider({ children, service = defaultAdminService }: { children: ReactNode; service?: AdminService }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const version = ++request.current;
    setLoading(true);
    setError('');
    try {
      const result = await service.load();
      if (version === request.current) setData(result);
    } catch (failure) {
      if (version === request.current) {
        setError(failure instanceof Error ? failure.message : 'Không thể tải dữ liệu.');
        setData(null);
      }
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, [service]);

  const refreshSilent = useCallback(async () => {
    const version = ++request.current;
    try {
      const result = await service.load();
      if (version === request.current) setData(result);
    } catch {
      /* Keep current data intact during background polling. */
    }
  }, [service]);

  useEffect(() => {
    void refresh();
    return () => {
      request.current++;
    };
  }, [refresh]);

  useEffect(() => {
    const isLiveApi = service === defaultAdminService && import.meta.env.VITE_DEMO !== 'true' && Boolean(getApiBaseUrl());
    if (!isLiveApi || typeof window === 'undefined' || typeof document === 'undefined') return;
    const onVisible = () => {
      if (!document.hidden) void refreshSilent();
    };
    const timer = window.setInterval(onVisible, LIVE_POLL_INTERVAL_MS);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [service, refreshSilent]);

  return (
    <AdminContext.Provider
      value={{
        data,
        loading,
        error,
        refresh,
        service,
        demoState: state => {
          service.setDemoState?.(state);
          void refresh();
        },
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}
export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error('AdminProvider is required');
  return value;
}
export function useOptionalAdmin() {
  return useContext(AdminContext);
}
