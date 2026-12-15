import { useState } from 'react';
import { Mic } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../auth/AuthContext';
import { MobileVoiceAssistantPanel } from '../../pages/mobile/MobileVoiceAssistantPanel';
import { fetchMySummary } from '../../services/mobileApi';
import '../../pages/mobile/mobile.css';

interface SummaryMeta {
  me?: { scope_label?: string };
  suggestions?: string[];
}

export function FloatingVoiceAssistant({ inHeader = false }: { inHeader?: boolean }) {
  const { currentUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [scopeLabel, setScopeLabel] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);

  const defaultScope =
    currentUser.vaiTro === 'khach-hang'
      ? 'Phạm vi cá nhân • Khách hàng'
      : currentUser.vaiTro === 'tai-xe'
        ? 'Phạm vi cá nhân • Tài xế'
        : 'Phạm vi quản lý • Điều phối';

  const defaultSuggestions =
    currentUser.vaiTro === 'khach-hang'
      ? ['Lô hàng của tôi đang ở đâu?', 'Nhiệt độ hiện tại bao nhiêu?']
      : currentUser.vaiTro === 'tai-xe'
        ? ['Kiểm tra nhiệt độ', 'Có cảnh báo gì không?']
        : ['Có cảnh báo nào đang mở?', 'Tổng quan các chuyến đang chạy'];

  const handleOpen = () => {
    setOpen(true);
    if (scopeLabel === null) {
      void fetchMySummary<SummaryMeta>()
        .then(data => {
          if (data?.me?.scope_label) setScopeLabel(data.me.scope_label);
          if (Array.isArray(data?.suggestions) && data.suggestions.length > 0) {
            setSuggestions(data.suggestions);
          }
        })
        .catch(() => {
          // Fallback to role defaults in demo/offline mode.
        });
    }
  };

  return (
    <>
      <button
        type="button"
        className={inHeader ? 'admin-primary' : 'cm-fab'}
        style={inHeader ? undefined : { right: 16, bottom: 18 }}
        aria-label="Hỏi trợ lý"
        aria-expanded={open}
        title="Hỏi trợ lý"
        onClick={handleOpen}
      >
        <Mic size={inHeader ? 16 : 18} />
        <span className={inHeader ? 'hidden sm:inline' : undefined}>Hỏi trợ lý</span>
      </button>

      {open && createPortal(
        <div className="cm-sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="cm-sheet" onClick={e => e.stopPropagation()}>
            <MobileVoiceAssistantPanel
              scopeLabel={scopeLabel ?? defaultScope}
              suggestions={suggestions ?? [...defaultSuggestions, 'Gợi ý nhiệt độ theo loại hàng']}
              onClose={() => setOpen(false)}
            />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
