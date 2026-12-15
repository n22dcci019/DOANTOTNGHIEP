import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { createDriverService } from './driverService';
import { createDriverApiService } from './driverApiService';
import { getApiBaseUrl } from './apiClient';
import { useDashboardData } from './useDashboardData';
import type { DriverData, DriverService } from './driverTypes';
import type { DemoState } from './adminTypes';

interface Value {
  data: DriverData | null;
  loading: boolean;
  error: string;
  service: DriverService;
  refresh: () => Promise<void>;
  demoState: (state: DemoState) => void;
}
const DriverContext = createContext<Value | null>(null);
export function DriverProvider({ children, service: supplied }: { children: ReactNode; service?: DriverService }) {
  const { currentUser } = useAuth();
  const service = useMemo(
    () => supplied ?? (getApiBaseUrl() ? createDriverApiService(currentUser) : createDriverService(currentUser)),
    [supplied, currentUser.id],
  );
  const { data, loading, error, refresh } = useDashboardData(service, !supplied && Boolean(getApiBaseUrl()));
  return (
    <DriverContext.Provider
      value={{
        data,
        loading,
        error,
        service,
        refresh,
        demoState: state => {
          service.setDemoState?.(state);
          void refresh();
        },
      }}
    >
      {children}
    </DriverContext.Provider>
  );
}
export function useDriver() {
  const context = useContext(DriverContext);
  if (!context) throw new Error('DriverProvider is required');
  return context;
}
export function useOptionalDriver() {
  return useContext(DriverContext);
}
