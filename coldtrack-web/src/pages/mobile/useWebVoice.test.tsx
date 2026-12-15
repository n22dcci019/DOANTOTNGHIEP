// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWebVoice } from './useWebVoice';
import { selectVietnameseVoice } from './vietnameseSpeech';
import type { MobileVoiceQueryResponse } from '../../services/mobileApi';

const english = { lang: 'en-US', name: 'English', default: true } as SpeechSynthesisVoice;
const vietnamese = { lang: 'vi-VN', name: 'Tiếng Việt', default: false } as SpeechSynthesisVoice;

class Utterance {
  text: string;
  lang = '';
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  constructor(text: string) { this.text = text; }
}

class Synthesis extends EventTarget {
  voices: SpeechSynthesisVoice[] = [english];
  getVoices = vi.fn(() => this.voices);
  speak = vi.fn<(utterance: Utterance) => void>();
  cancel = vi.fn();
}

let synthesis: Synthesis;
beforeEach(() => {
  vi.useFakeTimers();
  synthesis = new Synthesis();
  vi.stubGlobal('speechSynthesis', synthesis);
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Vietnamese speech playback', () => {
  it('waits for a late Vietnamese voice instead of speaking with the English default', async () => {
    const { result } = renderHook(useWebVoice);
    let speech: Promise<void>;
    act(() => { speech = result.current.speakText('Tôm đông lạnh, từ âm 22 đến âm 18 độ C.'); });
    expect(synthesis.speak).not.toHaveBeenCalled();
    await act(async () => {
      synthesis.dispatchEvent(new Event('voiceschanged'));
      synthesis.voices.push(vietnamese);
      synthesis.dispatchEvent(new Event('voiceschanged'));
      await speech;
    });
    expect(synthesis.speak).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      lang: 'vi-VN', voice: vietnamese, text: 'Tôm đông lạnh, từ âm 22 đến âm 18 độ C.',
    }));
    expect(result.current.isSpeaking).toBe(true);
    act(() => synthesis.speak.mock.calls[0][0].onend?.());
    expect(result.current.isSpeaking).toBe(false);
  });

  it('reports a missing Vietnamese voice, then recovers when the voice is installed', async () => {
    const { result } = renderHook(useWebVoice);
    act(() => { void result.current.speakText('Nhiệt độ hiện tại'); });
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(synthesis.speak).not.toHaveBeenCalled();
    expect(result.current.errorMessage).toContain('chưa có giọng đọc tiếng Việt');
    expect(result.current.isSpeaking).toBe(false);
    synthesis.voices.push(vietnamese);
    await act(() => result.current.speakText('Nhiệt độ hiện tại'));
    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    expect(result.current.errorMessage).toBeNull();
  });

  it('only speaks the authorized spoken text, with a Vietnamese voice even when English is default', async () => {
    synthesis.voices.push(vietnamese);
    const { result } = renderHook(useWebVoice);
    const response = { display_text: 'DISPLAY ONLY', spoken_text: 'Nhiệt độ âm 18 phẩy 5 độ C.' } as MobileVoiceQueryResponse;
    await act(() => result.current.speakScopedResponse(response));
    expect(synthesis.speak.mock.calls[0][0]).toMatchObject({ text: response.spoken_text, voice: vietnamese });
  });

  it.each(['stop', 'toggle', 'unmount'])('cancels queued speech on %s before voices arrive', async action => {
    const { result, unmount } = renderHook(useWebVoice);
    act(() => { void result.current.speakText('Không được đọc sau khi hủy'); });
    act(() => {
      if (action === 'stop') result.current.stopSpeaking();
      if (action === 'toggle') result.current.toggleTts();
      if (action === 'unmount') unmount();
    });
    await act(async () => {
      synthesis.voices.push(vietnamese);
      synthesis.dispatchEvent(new Event('voiceschanged'));
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(synthesis.speak).not.toHaveBeenCalled();
  });

  it('ignores cancellation events from an older answer and exposes playback errors', async () => {
    synthesis.voices.push(vietnamese);
    const { result } = renderHook(useWebVoice);
    await act(() => result.current.speakText('Câu trước'));
    const old = synthesis.speak.mock.calls[0][0];
    await act(() => result.current.speakText('Câu mới'));
    act(() => old.onerror?.({ error: 'interrupted' }));
    expect(result.current.isSpeaking).toBe(true);
    act(() => synthesis.speak.mock.calls[1][0].onerror?.({ error: 'network' }));
    expect(result.current.isSpeaking).toBe(false);
    expect(result.current.errorMessage).toContain('kết nối mạng');
  });

  it('matches Vietnamese language tags precisely, including underscore locales', () => {
    expect(selectVietnameseVoice([english, { ...vietnamese, lang: 'VI_vn' }])?.lang).toBe('VI_vn');
    expect(selectVietnameseVoice([{ ...english, lang: 'vic' }])).toBeUndefined();
  });
});
