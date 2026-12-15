import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:speech_to_text/speech_to_text.dart';
import '../models/coldtrack_models.dart';

class VoiceService extends ChangeNotifier {
  VoiceService() {
    _tts.setStartHandler(() {
      if (_disposed || !_ttsEnabled) return;
      _isSpeaking = true;
      _notify();
    });
    _tts.setCompletionHandler(() {
      _isSpeaking = false;
      _notify();
    });
    _tts.setCancelHandler(() {
      _isSpeaking = false;
      _notify();
    });
    _tts.setErrorHandler((_) {
      _isSpeaking = false;
      _errorMessage = 'Không phát được giọng đọc tiếng Việt. Kiểm tra giọng tiếng Việt trong cài đặt chuyển văn bản thành giọng nói rồi thử lại.';
      _notify();
    });
  }

  final SpeechToText _stt = SpeechToText();
  final FlutterTts _tts = FlutterTts();

  Future<void>? _initializing;
  bool _disposed = false;
  int _speechRequest = 0;
  bool _speechAvailable = false;
  bool _isListening = false;
  bool _isSpeaking = false;
  bool _ttsEnabled = true;
  String _partialTranscript = '';
  String? _errorMessage;

  bool get speechAvailable => _speechAvailable;
  bool get isListening => _isListening;
  bool get isSpeaking => _isSpeaking;
  bool get ttsEnabled => _ttsEnabled;
  String get partialTranscript => _partialTranscript;
  String? get errorMessage => _errorMessage;

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  Future<void> init() => _initializing ??= _initialize();

  Future<void> _initialize() async {
    // Recognition initialization is independent of text-to-speech playback.
    try {
      _speechAvailable = await _stt.initialize(
        onStatus: (status) {
          if (status == 'done' || status == 'notListening') {
            _isListening = false;
            _notify();
          }
        },
        onError: (err) {
          _isListening = false;
          _errorMessage = 'Không nhận diện được giọng nói (${err.errorMsg}).';
          _notify();
        },
      );
    } catch (_) {
      _speechAvailable = false;
    }
    _notify();
  }

  Future<bool> _configureVietnameseVoice() async {
    const unavailable = 'Thiết bị chưa có giọng đọc tiếng Việt. Hãy cài hoặc bật dữ liệu giọng nói Tiếng Việt trong cài đặt chuyển văn bản thành giọng nói, rồi nhấn Nghe lại.';
    final voices = await _tts.getVoices;
    Map<String, String>? selected;
    if (voices is List) {
      for (final voice in voices) {
        if (voice is! Map) continue;
        final locale = voice['locale']?.toString() ?? '';
        final language = locale.replaceAll('_', '-').toLowerCase();
        final name = voice['name']?.toString() ?? '';
        if (!RegExp(r'^vi(?:-|$)').hasMatch(language) || name.isEmpty) continue;
        selected = {'name': name, 'locale': locale};
        if (language == 'vi-vn') break;
      }
    }
    if (selected == null) {
      _errorMessage = unavailable;
      return false;
    }
    final locale = selected['locale']!;
    if (await _tts.isLanguageAvailable(locale) != true ||
        await _tts.setLanguage(locale) != 1 ||
        await _tts.setVoice(selected) != 1) {
      _errorMessage = unavailable;
      return false;
    }
    await _tts.setSpeechRate(0.5);
    await _tts.setPitch(1.0);
    return true;
  }

  void toggleTts() {
    _ttsEnabled = !_ttsEnabled;
    if (!_ttsEnabled) {
      stopSpeaking();
      _errorMessage = null;
    }
    _notify();
  }

  Future<void> stopSpeaking() async {
    _speechRequest++;
    try {
      await _tts.stop();
    } catch (_) {}
    _isSpeaking = false;
    _notify();
  }

  /// Strictly speaks ONLY backend-authorized `spokenText` from VoiceQueryResponse.
  Future<void> speakScopedResponse(VoiceQueryResponse response) async {
    if (_disposed || !_ttsEnabled || response.spokenText.trim().isEmpty) return;
    final request = ++_speechRequest;
    _errorMessage = null;
    try {
      await _tts.stop();
      if (_disposed || !_ttsEnabled || request != _speechRequest) return;
      // Recheck on every playback: the user may have installed a voice since the last attempt.
      final ready = await _configureVietnameseVoice();
      if (_disposed || !_ttsEnabled || request != _speechRequest) return;
      if (!ready) {
        _isSpeaking = false;
        _notify();
        return;
      }
      if (await _tts.speak(response.spokenText) != 1) {
        _errorMessage = 'Không phát được giọng đọc tiếng Việt. Vui lòng nhấn Nghe lại.';
        _isSpeaking = false;
      }
      _notify();
    } catch (_) {
      if (_disposed || !_ttsEnabled || request != _speechRequest) return;
      _isSpeaking = false;
      _errorMessage = 'Không khởi động được giọng đọc tiếng Việt. Kiểm tra cài đặt giọng nói trên thiết bị rồi thử lại.';
      _notify();
    }
  }

  Future<void> startListening({required ValueChanged<String> onFinalResult}) async {
    await init();
    await stopSpeaking();
    _errorMessage = null;
    _partialTranscript = '';

    if (!_speechAvailable) {
      _errorMessage = 'Thiết bị chưa hỗ trợ nhận diện giọng nói hoặc chưa cấp quyền Micro.';
      _notify();
      return;
    }

    _isListening = true;
    _notify();

    await _stt.listen(
      localeId: 'vi_VN',
      listenFor: const Duration(seconds: 15),
      pauseFor: const Duration(seconds: 3),
      onResult: (result) {
        _partialTranscript = result.recognizedWords;
        _notify();
        if (result.finalResult && result.recognizedWords.trim().isNotEmpty) {
          _isListening = false;
          _notify();
          onFinalResult(result.recognizedWords.trim());
        }
      },
    );
  }

  Future<void> stopListening() async {
    try {
      await _stt.stop();
    } catch (_) {}
    _isListening = false;
    _notify();
  }

  @override
  void dispose() {
    _disposed = true;
    _speechRequest++;
    _stt.cancel();
    _tts.stop();
    super.dispose();
  }
}
