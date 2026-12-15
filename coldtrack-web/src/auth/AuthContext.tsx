import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { NguoiDung, VaiTro } from '../mock/types';
import { AuthError, authService, loadSessionUser, restoreAuthSession, signOut } from './service';
import type { RegisterInput } from './service';
import { getSupabaseClient } from './supabase';
interface AuthContextType {
  currentUser: NguoiDung;
  setRole: (role: VaiTro) => void;
  setUser: (user: NguoiDung) => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string;
  login: (email: string, password: string) => Promise<NguoiDung>;
  register: (input: RegisterInput) => Promise<NguoiDung | null>;
  logout: () => Promise<void>;
  loginAs: (userKey: 'admin' | 'khachHang' | 'taiXe') => void;
}
const AuthContext = createContext<AuthContextType | undefined>(undefined);
const anonymousUser: NguoiDung = { id: '', ten: '', email: '', vaiTro: 'khach-hang', nhanHienThi: '' };
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<NguoiDung | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const request = useRef(0);
  const signingIn = useRef(false);
  const sessionToken = useRef('');

  const updateIdentity = useCallback(async (load: () => Promise<NguoiDung | null>, showLoading = false) => {
    const id = ++request.current;
    if (showLoading) setIsLoading(true);
    setAuthError('');
    try {
      const next = await load();
      if (id !== request.current) throw new AuthError('Phiên đăng nhập đã thay đổi. Vui lòng thử lại.');
      setUser(next);
      return next;
    } catch (error) {
      const failure = error instanceof Error ? error : new AuthError('Không thể khôi phục phiên đăng nhập.');
      if (id === request.current) {
        setUser(null);
        if (!signingIn.current) setAuthError(failure.message);
        if (failure instanceof AuthError && failure.invalidateSession) {
          try { await signOut(); } catch { /* Keep the account error visible even if Auth is unavailable. */ }
        }
      }
      throw failure;
    } finally {
      if (id === request.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.VITE_DEMO === 'true') {
      void updateIdentity(restoreAuthSession, true).catch(() => {});
      return () => { request.current++; };
    }
    let unsubscribe = () => {};
    try {
      const { data } = getSupabaseClient().auth.onAuthStateChange((event, session) => {
        const previousToken = sessionToken.current;
        sessionToken.current = session?.access_token ?? '';
        if (event === 'INITIAL_SESSION') return;
        if (event === 'SIGNED_OUT') {
          request.current++;
          setUser(null);
          setIsLoading(false);
          return;
        }
        if (signingIn.current) return;
        if (event === 'SIGNED_IN' && sessionToken.current === previousToken) return;
        // Do not await Supabase calls inside its auth-event callback.
        void updateIdentity(() => session ? loadSessionUser(session.access_token) : Promise.resolve(null), event !== 'TOKEN_REFRESHED').catch(() => {});
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch { /* Session restoration below reports missing configuration. */ }
    void updateIdentity(restoreAuthSession, true).catch(() => {});
    return () => { request.current++; unsubscribe(); };
  }, [updateIdentity]);

  const login = async (email: string, password: string) => {
    signingIn.current = true;
    try {
      const next = await updateIdentity(() => authService.login(email, password));
      if (!next) throw new AuthError('Không thể tạo phiên đăng nhập.');
      return next;
    } finally { signingIn.current = false; }
  };

  const logout = async () => {
    request.current++;
    setUser(null);
    setIsLoading(false);
    setAuthError('');
    try { await signOut(); } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Không thể hoàn tất đăng xuất.');
    }
  };

  const register = async (input: RegisterInput) => {
    signingIn.current = true;
    try {
      return await updateIdentity(async () => (await authService.register(input)) || null);
    } finally { signingIn.current = false; }
  };

  // Legacy demo setters refresh the verified identity instead of impersonating a user.
  const refreshIdentity = () => { void updateIdentity(restoreAuthSession, true).catch(() => {}); };
  return <AuthContext.Provider value={{
    currentUser: user ?? anonymousUser, isAuthenticated: user !== null, isLoading, authError,
    login, register, logout, setUser: refreshIdentity, setRole: refreshIdentity, loginAs: refreshIdentity,
  }}>{children}</AuthContext.Provider>;
}
export function useAuth(): AuthContextType { const context = useContext(AuthContext); if (!context) throw new Error('useAuth must be used within an AuthProvider'); return context; }
