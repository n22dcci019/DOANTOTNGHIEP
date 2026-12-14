import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Snowflake } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';

export function MobileLoginView() {
  const { login, authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [obscure, setObscure] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = error || authError || null;

  return (
    <div className="cm-login-wrap">
      <Link className="cm-login-brand" to="/" state={{ showLanding: true }} aria-label="ColdTrack – Về trang chủ">
        <div className="cm-login-logo">
          <Snowflake size={28} />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a' }}>ColdTrack</h1>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Giám sát chuỗi cung ứng lạnh</p>
        </div>
      </Link>

      <form
        className="cm-card"
        style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
        onSubmit={e => void handleSubmit(e)}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
            Đăng nhập hệ thống
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
            Ứng dụng tự động mở giao diện theo vai trò Tài xế, Người quản lý hoặc Khách hàng.
          </p>
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Email</span>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Mail size={16} color="#64748b" style={{ position: 'absolute', left: 12 }} />
            <input
              type="email"
              required
              autoComplete="email"
              className="cm-input"
              style={{ paddingLeft: 38 }}
              placeholder="name@company.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Mật khẩu</span>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Lock size={16} color="#64748b" style={{ position: 'absolute', left: 12 }} />
            <input
              type={obscure ? 'password' : 'text'}
              required
              autoComplete="current-password"
              className="cm-input"
              style={{ paddingLeft: 38, paddingRight: 40 }}
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="cm-icon-btn-dark"
              style={{ position: 'absolute', right: 4, width: 32, height: 32 }}
              aria-label={obscure ? 'Hiện mật khẩu' : 'Ẩn mật khẩu'}
              onClick={() => setObscure(prev => !prev)}
            >
              {obscure ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          </div>
        </label>

        {displayError && (
          <div
            role="alert"
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 10,
              padding: 10,
              fontSize: 13,
              color: '#dc2626',
            }}
          >
            {displayError}
          </div>
        )}

        <button type="submit" className="cm-btn-primary" disabled={submitting}>
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>

      <div style={{ textAlign: 'center', fontSize: 13 }}>
        <Link to="/" style={{ color: '#0369a1', fontWeight: 600, textDecoration: 'none' }}>
          Mở giao diện Web đầy đủ
        </Link>
      </div>
    </div>
  );
}
