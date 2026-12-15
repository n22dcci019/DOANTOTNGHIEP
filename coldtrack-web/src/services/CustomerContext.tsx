import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { createCustomerService } from './customerService';
import { createCustomerApiService } from './customerApiService';
import { getApiBaseUrl } from './apiClient';
import { useDashboardData } from './useDashboardData';
import type { CustomerData, CustomerService } from './customerTypes';
import type { DemoState } from './adminTypes';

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
  const { data, loading, error, refresh } = useDashboardData(service, !supplied && Boolean(getApiBaseUrl()));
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
