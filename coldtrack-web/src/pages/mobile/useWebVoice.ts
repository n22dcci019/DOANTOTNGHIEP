import { useCallback, useEffect, useRef, useState } from 'react';
import type { MobileVoiceQueryResponse } from '../../services/mobileApi';
import { VIETNAMESE_VOICE_UNAVAILABLE, vietnameseSpeechError, waitForVietnameseVoice } from './vietnameseSpeech';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function mapSpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Trình duyệt chưa được cấp quyền Micro. Vui lòng cho phép Micro hoặc nhập chữ.';
    case 'no-speech':
      return 'Không nghe thấy giọng nói. Vui lòng thử lại hoặc nhập chữ.';
    case 'audio-capture':
      return 'Không tìm thấy Micro trên thiết bị.';
    case 'network':
      return 'Lỗi mạng khi nhận diện giọng nói. Vui lòng thử lại.';
    default:
      return `Không nhận diện được giọng nói (${code}).`;
  }
}

export function useWebVoice() {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechRequestRef = useRef<AbortController | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const ttsEnabledRef = useRef(true);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [partialTranscript, setPartialTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const speechSupported = getSpeechRecognitionCtor() !== null;
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stopSpeaking = useCallback(() => {
    speechRequestRef.current?.abort();
    speechRequestRef.current = null;
    utteranceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors on unsupported browsers.
      }
    }
    setIsSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already stopped.
    }
    setIsListening(false);
  }, []);

  const toggleTts = useCallback(() => {
    ttsEnabledRef.current = !ttsEnabledRef.current;
    setTtsEnabled(ttsEnabledRef.current);
    if (!ttsEnabledRef.current) {
      stopSpeaking();
      setErrorMessage(null);
    }
  }, [stopSpeaking]);

  const speakText = useCallback(
    async (text: string) => {
      if (!ttsEnabledRef.current || !text.trim()) return;
      stopSpeaking();
      setErrorMessage(null);
      if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
        setErrorMessage('Trình duyệt chưa hỗ trợ đọc giọng nói. Bạn vẫn có thể xem câu trả lời bằng chữ.');
        return;
      }
      const request = new AbortController();
      speechRequestRef.current = request;
      try {
        const synthesis = window.speechSynthesis;
        const viVoice = await waitForVietnameseVoice(synthesis, request.signal);
        if (request.signal.aborted) return;
        if (!viVoice) {
          setErrorMessage(VIETNAMESE_VOICE_UNAVAILABLE);
          return;
        }
        const utterance = new SpeechSynthesisUtterance(text.normalize('NFC'));
        utterance.lang = 'vi-VN';
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.voice = viVoice;
        utteranceRef.current = utterance;
        utterance.onstart = () => {
          if (!request.signal.aborted) setIsSpeaking(true);
        };
        utterance.onend = () => {
          if (request.signal.aborted) return;
          utteranceRef.current = null;
          setIsSpeaking(false);
        };
        utterance.onerror = event => {
          if (request.signal.aborted) return;
          utteranceRef.current = null;
          setIsSpeaking(false);
          setErrorMessage(vietnameseSpeechError(event.error));
        };
        setIsSpeaking(true);
        synthesis.speak(utterance);
      } catch {
        if (request.signal.aborted) return;
        setIsSpeaking(false);
        setErrorMessage(vietnameseSpeechError('synthesis-failed'));
      }
    },
    [stopSpeaking],
  );

  /** Strictly speaks ONLY backend-authorized `spoken_text` from VoiceQueryResponse. */
  const speakScopedResponse = useCallback(
    (response: MobileVoiceQueryResponse) => {
      return speakText(response.spoken_text);
    },
    [speakText],
  );

  const startListening = useCallback(
    (onFinalResult: (transcript: string) => void) => {
      stopSpeaking();
      setErrorMessage(null);
      setPartialTranscript('');

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setErrorMessage('Trình duyệt chưa hỗ trợ nhận diện giọng nói. Bạn có thể bấm biểu tượng bàn phím để nhập chữ.');
        return;
      }

      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore abort errors.
      }

      const recognition = new Ctor();
      recognition.lang = 'vi-VN';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      let submitted = false;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        const preview = (finalText || interim).trim();
        setPartialTranscript(preview);
        if (finalText.trim() && !submitted) {
          submitted = true;
          setIsListening(false);
          onFinalResult(finalText.trim());
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        if (event.error !== 'aborted') {
          setErrorMessage(mapSpeechError(event.error));
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      try {
        recognition.start();
      } catch {
        setIsListening(false);
        setErrorMessage('Không thể khởi động Micro. Vui lòng thử lại hoặc nhập chữ.');
      }
    },
    [stopSpeaking],
  );

  useEffect(() => {
    return () => {
      speechRequestRef.current?.abort();
      utteranceRef.current = null;
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors.
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cleanup errors.
        }
      }
    };
  }, []);

  return {
    speechSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    ttsEnabled,
    partialTranscript,
    errorMessage,
    toggleTts,
    startListening,
    stopListening,
    speakText,
    speakScopedResponse,
    stopSpeaking,
  };
}
