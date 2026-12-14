import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { MobileCustomerView } from './MobileCustomerView';
import { MobileDriverView } from './MobileDriverView';
import { MobileLoginView } from './MobileLoginView';
import { MobileManagerView } from './MobileManagerView';
import './mobile.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function MobileAppPage() {
  const { currentUser, isAuthenticated, isLoading, logout } = useAuth();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="cm-viewport">
      <div className="cm-shell">
        {installPrompt && (
          <div
            style={{
              background: '#0369a1',
              color: '#ffffff',
              padding: '8px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 12,
            }}
          >
            <span>Cài ColdTrack lên màn hình chính để dùng như app.</span>
            <button
              type="button"
              onClick={() => void handleInstall()}
              style={{
                border: '1px solid rgba(255,255,255,0.45)',
                background: 'rgba(255,255,255,0.16)',
                color: '#ffffff',
                borderRadius: 8,
                padding: '4px 10px',
                fontSize: 12,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Download size={14} />
              Cài đặt
            </button>
          </div>
        )}

        {isLoading ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
            Đang khôi phục phiên đăng nhập…
          </div>
        ) : !isAuthenticated ? (
          <MobileLoginView />
        ) : currentUser.vaiTro === 'khach-hang' ? (
          <MobileCustomerView onLogout={logout} />
        ) : currentUser.vaiTro === 'tai-xe' ? (
          <MobileDriverView onLogout={logout} />
        ) : currentUser.vaiTro === 'dieu-phoi' ? (
          <MobileManagerView onLogout={logout} />
        ) : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
            <p style={{ margin: 0, textAlign: 'center' }}>
              Vai trò tài khoản không được hỗ trợ trên ứng dụng.
            </p>
            <button type="button" className="cm-btn-primary" onClick={() => void logout()}>
              Đăng xuất
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
