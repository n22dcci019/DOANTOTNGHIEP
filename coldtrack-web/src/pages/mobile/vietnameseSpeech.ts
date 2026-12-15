export const VIETNAMESE_VOICE_UNAVAILABLE =
  'Thiết bị chưa có giọng đọc tiếng Việt. Hãy cài hoặc bật giọng tiếng Việt trong cài đặt giọng nói, hoặc dùng trình duyệt hỗ trợ tiếng Việt, rồi nhấn Nghe lại.';

export function selectVietnameseVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const language = (voice: SpeechSynthesisVoice) => voice.lang.trim().replaceAll('_', '-').toLowerCase();
  const vietnamese = voices.filter(voice => /^vi(?:-|$)/.test(language(voice)));
  return vietnamese.find(voice => language(voice) === 'vi-vn') ?? vietnamese[0];
}

/** Wait for the browser's asynchronous voice inventory; never use the OS default language. */
export function waitForVietnameseVoice(
  synthesis: SpeechSynthesis,
  signal: AbortSignal,
): Promise<SpeechSynthesisVoice | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);
  const current = selectVietnameseVoice(synthesis.getVoices());
  if (current) return Promise.resolve(current);
  return new Promise(resolve => {
    const finish = (voice?: SpeechSynthesisVoice) => {
      clearTimeout(timeout);
      synthesis.removeEventListener('voiceschanged', check);
      signal.removeEventListener('abort', abort);
      resolve(voice);
    };
    const check = () => {
      const voice = selectVietnameseVoice(synthesis.getVoices());
      if (voice) finish(voice);
    };
    const abort = () => finish();
    const timeout = setTimeout(() => finish(selectVietnameseVoice(synthesis.getVoices())), 3000);
    synthesis.addEventListener('voiceschanged', check);
    signal.addEventListener('abort', abort, { once: true });
    check();
  });
}

export function vietnameseSpeechError(code: string): string | null {
  if (code === 'canceled' || code === 'interrupted') return null;
  if (code === 'language-unavailable' || code === 'voice-unavailable') return VIETNAMESE_VOICE_UNAVAILABLE;
  if (code === 'not-allowed') return 'Trình duyệt chưa cho phép phát giọng nói. Hãy nhấn Nghe lại.';
  if (code === 'network') return 'Không tải được giọng đọc tiếng Việt. Kiểm tra kết nối mạng rồi nhấn Nghe lại.';
  return 'Không phát được giọng đọc tiếng Việt. Vui lòng thử Nghe lại.';
}
