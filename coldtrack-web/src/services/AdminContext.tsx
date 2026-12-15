import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { adminService } from './adminService';
import { createAdminApiService } from './adminApiService';
import { getApiBaseUrl } from './apiClient';
import { useDashboardData } from './useDashboardData';
import type { AdminData, AdminService, DemoState } from './adminTypes';

interface AdminContextValue {
  data: AdminData | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  service: AdminService;
  demoState: (state: DemoState) => void;
}
const AdminContext = createContext<AdminContextValue | null>(null);
export function AdminProvider({ children, service: supplied }: { children: ReactNode; service?: AdminService }) {
  const service = useMemo(
    () => supplied ?? (getApiBaseUrl() ? createAdminApiService() : adminService),
    [supplied],
  );
  const { data, loading, error, refresh } = useDashboardData(service, !supplied && Boolean(getApiBaseUrl()));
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
