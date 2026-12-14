import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { createCustomerService } from './customerService';
import { createCustomerApiService } from './customerApiService';
import { getApiBaseUrl } from './apiClient';
import type { CustomerData, CustomerService } from './customerTypes';
import type { DemoState } from './adminTypes';

const LIVE_POLL_INTERVAL_MS = 10_000;

interface Value {
  data: CustomerData | null;
  loading: boolean;
  error: string;
  service: CustomerService;
  refresh: () => Promise<void>;
  demoState: (state: DemoState) => void;
}
const CustomerContext = createContext<Value | null>(null);
export function CustomerProvider({ children, service: supplied }: { children: ReactNode; service?: CustomerService }) {
  const { currentUser } = useAuth();
  const service = useMemo(
    () => supplied ?? (getApiBaseUrl() ? createCustomerApiService(currentUser) : createCustomerService(currentUser)),
    [supplied, currentUser.id],
  );
  const [data, setData] = useState<CustomerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError('');
    try {
      const result = await service.load();
      if (id === request.current) setData(result);
    } catch (failure) {
      if (id === request.current) {
        setError(failure instanceof Error ? failure.message : 'Không thể tải dữ liệu.');
        setData(null);
      }
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [service]);
  const refreshSilent = useCallback(async () => {
    const id = ++request.current;
    try {
      const result = await service.load();
      if (id === request.current) setData(result);
    } catch {
      /* Keep current data intact during background polling. */
    }
  }, [service]);
  useEffect(() => {
    setData(null);
    void refresh();
    return () => {
      request.current++;
    };
  }, [refresh]);
  useEffect(() => {
    const isLiveApi = !supplied && import.meta.env.VITE_DEMO !== 'true' && Boolean(getApiBaseUrl());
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
  }, [supplied, refreshSilent]);
  return (
    <CustomerContext.Provider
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
    </CustomerContext.Provider>
  );
}
export function useCustomer() {
  const context = useContext(CustomerContext);
  if (!context) throw new Error('CustomerProvider is required');
  return context;
}
export function useOptionalCustomer() {
  return useContext(CustomerContext);
}
