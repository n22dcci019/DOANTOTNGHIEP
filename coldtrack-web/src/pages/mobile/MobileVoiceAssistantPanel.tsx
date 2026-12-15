import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Mic,
  RotateCcw,
  Send,
  MessagesSquare,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  acknowledgeAlert,
  sendVoiceQuery,
  updateTripNotes,
  validateThresholdRange,
  type TemperatureRecommendation,
  type MobilePendingVoiceAction,
  type MobileVoiceQueryResponse,
} from '../../services/mobileApi';
import { useWebVoice } from './useWebVoice';

function sourceLabel(source: string) {
  switch (source) {
    case 'gemini':
      return 'Gemini';
    case 'groq':
      return 'Groq';
    case 'ollama':
      return 'Ollama';
    case 'local_fallback':
      return 'Đang dùng chế độ dự phòng';
    default:
      return 'Xử lý tại máy chủ';
  }
}

interface MobileVoiceAssistantPanelProps {
  scopeLabel: string;
  suggestions: string[];
  tripId?: string;
  shipmentId?: string;
  onActionCompleted?: () => Promise<void> | void;
  onUseTemperature?: (recommendation: TemperatureRecommendation) => void;
  draftDisabled?: boolean;
  draftLabel?: string;
  onClose?: () => void;
}

export function MobileVoiceAssistantPanel({
  scopeLabel,
  suggestions,
  tripId,
  shipmentId,
  onActionCompleted,
  onUseTemperature,
  draftDisabled,
  draftLabel = 'Điền ngưỡng',
  onClose,
}: MobileVoiceAssistantPanelProps) {
  const voice = useWebVoice();
  const [textInput, setTextInput] = useState('');
  const [history, setHistory] = useState<Array<{ question: string; answer: MobileVoiceQueryResponse }>>([]);
  const thread = useRef<HTMLDivElement>(null);
  const context = useRef<string | undefined>(undefined);
  const active = useRef(true);
  const [loading, setLoading] = useState(false);
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [response, setResponse] = useState<MobileVoiceQueryResponse | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [loading, response, history, errorText]);

  useEffect(() => {
    const messages = thread.current;
    if (!messages || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      messages.scrollTop = messages.scrollHeight;
    });
    observer.observe(messages);
    return () => observer.disconnect();
  }, []);

  const submitQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading || confirmingAction) return;
    if (lastTranscript && response) {
      setHistory(prev => [...prev.slice(-9), { question: lastTranscript, answer: response }]);
    }
    setResponse(null);
    voice.stopSpeaking();
    setLoading(true);
    setErrorText(null);
    setActionSuccess(null);
    setLastTranscript(trimmed);
    try {
      const res = await sendVoiceQuery(trimmed, {
        tripId,
        shipmentId,
        ...(context.current ? { contextDeviceCode: context.current } : {}),
        ...(response?.context_cargo ? { contextCargo: response.context_cargo } : {}),
      });
      if (!active.current) return;
      context.current = res.context_device_code ?? undefined;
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

  const activeSuggestions = response?.suggestions ?? suggestions;
  const recommendation = response?.allowed && response.intent === 'recommend_temperature'
    ? response.temperature_recommendation
    : undefined;

  return (
    <div className="cm-card cm-assistant">
      <div className="cm-row-between">
        <div className="cm-assistant-title">
          <MessagesSquare size={21} />
          <div>
            <strong>Trợ lý ColdTrack</strong>
            <small>{scopeLabel.split('•').at(-1)?.trim()}</small>
          </div>
        </div>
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
          {(lastTranscript || history.length > 0) && (
            <button
              type="button"
              className="cm-icon-btn-dark"
              aria-label="Cuộc trò chuyện mới"
              title="Cuộc trò chuyện mới"
              disabled={loading || confirmingAction || voice.isListening}
              onClick={() => {
                voice.stopSpeaking();
                context.current = undefined;
                setHistory([]);
                setResponse(null);
                setLastTranscript(null);
                setErrorText(null);
                setActionSuccess(null);
                setTextInput('');
              }}
            >
              <RotateCcw size={17} />
            </button>
          )}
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

      <div className="cm-assistant-thread" role="log" aria-label="Hội thoại" ref={thread}>
        {history.map(({ question, answer }, index) => (
          <div key={index}>
            <div className="cm-question">{question}</div>
            <div className="cm-answer">
              <small>{sourceLabel(answer.classifier)}</small>
              <div>{answer.display_text}</div>
            </div>
          </div>
        ))}
        {lastTranscript && <div className="cm-question">{lastTranscript}</div>}
        {loading && (
          <div role="status" className="cm-answer">
            Đang tra cứu…
          </div>
        )}
        {voice.isListening && voice.partialTranscript && (
          <div style={{ fontSize: 13, color: '#0284c7', fontWeight: 500 }}>
            Đang nghe: {voice.partialTranscript}
          </div>
        )}

        {errorText && <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 500 }}>{errorText}</div>}

        {voice.errorMessage && (
          <div style={{ fontSize: 13, color: '#ea580c', fontWeight: 500 }}>{voice.errorMessage}</div>
        )}

        {actionSuccess && <div style={{ fontSize: 13, color: '#15803d', fontWeight: 600 }}>{actionSuccess}</div>}

        {response && (
          <div className={response.allowed ? 'cm-answer' : 'cm-answer cm-answer-refused'}>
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
                {sourceLabel(response.classifier)}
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
            <div className="cm-answer-text">{response.display_text}</div>
            {onUseTemperature && recommendation && !validateThresholdRange(recommendation.min, recommendation.max) && (
              <button
                type="button"
                className="cm-btn-primary"
                style={{ width: '100%', marginTop: 10 }}
                disabled={draftDisabled || loading || voice.isListening}
                onClick={() => onUseTemperature(recommendation)}
              >
                <CheckCircle2 size={17} />
                {draftLabel}
              </button>
            )}
            {response.pending_action && (
              <button
                type="button"
                className="cm-btn-primary"
                style={{ width: '100%', marginTop: 10 }}
                disabled={confirmingAction || loading || voice.isListening}
                onClick={() => executePendingAction(response.pending_action!)}
              >
                <CheckCircle2 size={17} />
                {confirmingAction ? 'Đang xác nhận...' : response.pending_action.label}
              </button>
            )}
          </div>
        )}
      </div>

      {activeSuggestions.length > 0 && (
        <div className="cm-chips">
          {activeSuggestions.map(s => (
            <button
              key={s}
              type="button"
              className="cm-chip"
              disabled={loading || confirmingAction || voice.isListening}
              onClick={() => void submitQuery(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className="cm-row-gap"
        onSubmit={e => {
          e.preventDefault();
          e.stopPropagation();
          const text = textInput;
          setTextInput('');
          void submitQuery(text);
        }}
      >
        <input
          type="text"
          className="cm-input"
          maxLength={500}
          disabled={confirmingAction || voice.isListening}
          placeholder={onUseTemperature ? 'Ví dụ: tôm đông lạnh' : 'Nhập câu hỏi nghiệp vụ...'}
          value={textInput}
          onChange={e => setTextInput(e.target.value)}
          aria-label="Nhập câu hỏi nghiệp vụ"
        />
        <button
          type="submit"
          className="cm-btn-primary"
          style={{ height: 42, padding: '0 14px', flexShrink: 0 }}
          disabled={loading || confirmingAction || voice.isListening || !textInput.trim()}
          aria-label="Gửi câu hỏi"
        >
          <Send size={16} />
        </button>
      </form>

      <button
        type="button"
        className={voice.isListening ? 'cm-btn-danger' : 'cm-btn-primary'}
        style={{ width: '100%', height: 48 }}
        disabled={loading || confirmingAction}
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
        {loading ? 'Đang xử lý...' : voice.isListening ? 'Đang nghe... Chạm để dừng' : 'Nhấn để nói với Trợ lý'}
      </button>
    </div>
  );
}
