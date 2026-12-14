import { useState } from 'react';
import {
  CheckCircle2,
  Keyboard,
  Lock,
  Mic,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  acknowledgeAlert,
  sendVoiceQuery,
  updateTripNotes,
  type MobilePendingVoiceAction,
  type MobileVoiceQueryResponse,
} from '../../services/mobileApi';
import { useWebVoice } from './useWebVoice';

interface MobileVoiceAssistantPanelProps {
  scopeLabel: string;
  suggestions: string[];
  tripId?: string;
  shipmentId?: string;
  onActionCompleted?: () => Promise<void> | void;
  onClose?: () => void;
}

export function MobileVoiceAssistantPanel({
  scopeLabel,
  suggestions,
  tripId,
  shipmentId,
  onActionCompleted,
  onClose,
}: MobileVoiceAssistantPanelProps) {
  const voice = useWebVoice();
  const [textInput, setTextInput] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(!voice.speechSupported);
  const [loading, setLoading] = useState(false);
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [response, setResponse] = useState<MobileVoiceQueryResponse | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const submitQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setErrorText(null);
    setActionSuccess(null);
    setLastTranscript(trimmed);
    try {
      const res = await sendVoiceQuery(trimmed, { tripId, shipmentId });
      setResponse(res);
      voice.speakScopedResponse(res);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Không thể gửi câu hỏi tới trợ lý.');
    } finally {
      setLoading(false);
    }
  };

  const executePendingAction = async (action: MobilePendingVoiceAction) => {
    if (confirmingAction) return;
    setConfirmingAction(true);
    setErrorText(null);
    try {
      if (action.type === 'add_trip_note') {
        await updateTripNotes({
          tripId: String(action.payload.trip_id ?? ''),
          notes: String(action.payload.driver_notes ?? ''),
          tripVersion: Number(action.payload.version ?? 1),
        });
      } else if (action.type === 'acknowledge_alert') {
        await acknowledgeAlert({
          alertId: String(action.payload.alert_id ?? ''),
          alertVersion: Number(action.payload.version ?? 1),
        });
      }
      setActionSuccess('Đã thực hiện xác nhận thành công.');
      const doneRes: MobileVoiceQueryResponse = {
        allowed: true,
        role_code: response?.role_code ?? '',
        scope_label: response?.scope_label ?? scopeLabel,
        intent: response?.intent ?? '',
        classifier: response?.classifier ?? 'local',
        display_text: 'Đã lưu xác nhận thành công.',
        spoken_text: 'Đã lưu xác nhận thành công.',
        suggestions: response?.suggestions ?? suggestions,
        pending_action: null,
      };
      setResponse(doneRes);
      voice.speakScopedResponse(doneRes);
      if (onActionCompleted) {
        await onActionCompleted();
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Không thể thực hiện thao tác xác nhận.');
    } finally {
      setConfirmingAction(false);
    }
  };

  const activeSuggestions = response?.suggestions?.length ? response.suggestions : suggestions;

  return (
    <div className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="cm-row-between">
        <span className="cm-pill cm-pill-blue">
          <ShieldCheck size={14} />
          {scopeLabel}
        </span>
        <div className="cm-row-gap" style={{ gap: 2 }}>
          <button
            type="button"
            className="cm-icon-btn-dark"
            aria-label={voice.ttsEnabled ? 'Tắt đọc TTS' : 'Bật đọc TTS'}
            title={voice.ttsEnabled ? 'Tắt đọc TTS' : 'Bật đọc TTS'}
            onClick={voice.toggleTts}
          >
            {voice.ttsEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            className="cm-icon-btn-dark"
            aria-label="Nhập chữ"
            title="Nhập chữ"
            onClick={() => setShowKeyboard(prev => !prev)}
          >
            <Keyboard size={18} />
          </button>
          {onClose && (
            <button
              type="button"
              className="cm-icon-btn-dark"
              aria-label="Đóng trợ lý"
              title="Đóng"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {lastTranscript && (
        <div
          style={{
            background: '#f8fafc',
            borderRadius: 10,
            padding: 10,
            fontSize: 13,
            color: '#334155',
            fontStyle: 'italic',
          }}
        >
          Bạn hỏi: &ldquo;{lastTranscript}&rdquo;
        </div>
      )}

      {voice.isListening && voice.partialTranscript && (
        <div style={{ fontSize: 13, color: '#0284c7', fontWeight: 500 }}>
          Đang nghe: {voice.partialTranscript}
        </div>
      )}

      {errorText && (
        <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 500 }}>{errorText}</div>
      )}

      {voice.errorMessage && (
        <div style={{ fontSize: 13, color: '#ea580c', fontWeight: 500 }}>{voice.errorMessage}</div>
      )}

      {actionSuccess && (
        <div style={{ fontSize: 13, color: '#15803d', fontWeight: 600 }}>{actionSuccess}</div>
      )}

      {response && (
        <div
          style={{
            background: response.allowed ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${response.allowed ? '#bbf7d0' : '#fecaca'}`,
            borderRadius: 12,
            padding: 12,
          }}
        >
          <div className="cm-row-between" style={{ marginBottom: 4 }}>
            <span
              className="cm-row-gap"
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: response.allowed ? '#15803d' : '#b91c1c',
              }}
            >
              {response.allowed ? <Volume2 size={15} /> : <Lock size={15} />}
              {response.allowed ? 'Phản hồi trợ lý (TTS)' : 'Giới hạn quyền truy cập'}
            </span>
            {voice.isSpeaking ? (
              <button
                type="button"
                className="cm-btn-text-danger"
                onClick={voice.stopSpeaking}
                style={{ fontSize: 12 }}
              >
                Dừng đọc
              </button>
            ) : (
              <button
                type="button"
                className="cm-icon-btn-dark"
                aria-label="Nghe lại"
                title="Nghe lại"
                onClick={() => voice.speakScopedResponse(response)}
                style={{ width: 28, height: 28 }}
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
          <div style={{ fontSize: 14, color: '#0f172a', lineHeight: 1.4 }}>
            {response.display_text}
          </div>
          {response.pending_action && (
            <button
              type="button"
              className="cm-btn-primary"
              style={{ width: '100%', marginTop: 10 }}
              disabled={confirmingAction}
              onClick={() => executePendingAction(response.pending_action!)}
            >
              <CheckCircle2 size={17} />
              {confirmingAction ? 'Đang xác nhận...' : response.pending_action.label}
            </button>
          )}
        </div>
      )}

      {activeSuggestions.length > 0 && (
        <div className="cm-chips">
          {activeSuggestions.map(s => (
            <button
              key={s}
              type="button"
              className="cm-chip"
              disabled={loading}
              onClick={() => void submitQuery(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {showKeyboard && (
        <form
          className="cm-row-gap"
          onSubmit={e => {
            e.preventDefault();
            const text = textInput;
            setTextInput('');
            void submitQuery(text);
          }}
        >
          <input
            type="text"
            className="cm-input"
            placeholder="Nhập câu hỏi nghiệp vụ..."
            value={textInput}
            onChange={e => setTextInput(e.target.value)}
            aria-label="Nhập câu hỏi nghiệp vụ"
          />
          <button
            type="submit"
            className="cm-btn-primary"
            style={{ height: 42, padding: '0 14px', flexShrink: 0 }}
            disabled={loading || !textInput.trim()}
            aria-label="Gửi câu hỏi"
          >
            <Send size={16} />
          </button>
        </form>
      )}

      <button
        type="button"
        className={voice.isListening ? 'cm-btn-danger' : 'cm-btn-primary'}
        style={{ width: '100%', height: 48 }}
        disabled={loading}
        onClick={() => {
          if (voice.isListening) {
            voice.stopListening();
          } else {
            voice.startListening(transcript => {
              void submitQuery(transcript);
            });
          }
        }}
      >
        {voice.isListening ? <Square size={18} /> : <Mic size={18} />}
        {loading
          ? 'Đang xử lý...'
          : voice.isListening
            ? 'Đang nghe... Chạm để dừng'
            : 'Nhấn để nói với Trợ lý'}
      </button>
    </div>
  );
}
