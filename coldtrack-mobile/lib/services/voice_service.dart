import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:speech_to_text/speech_to_text.dart';
import '../models/coldtrack_models.dart';

class VoiceService extends ChangeNotifier {
  final SpeechToText _stt = SpeechToText();
  final FlutterTts _tts = FlutterTts();

  bool _initialized = false;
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

  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;
    try {
      await _tts.setLanguage('vi-VN');
      await _tts.setSpeechRate(0.5);
      await _tts.setPitch(1.0);
      _tts.setStartHandler(() {
        _isSpeaking = true;
        notifyListeners();
      });
      _tts.setCompletionHandler(() {
        _isSpeaking = false;
        notifyListeners();
      });
      _tts.setCancelHandler(() {
        _isSpeaking = false;
        notifyListeners();
      });
      _tts.setErrorHandler((_) {
        _isSpeaking = false;
        notifyListeners();
      });

      _speechAvailable = await _stt.initialize(
        onStatus: (status) {
          if (status == 'done' || status == 'notListening') {
            _isListening = false;
            notifyListeners();
          }
        },
        onError: (err) {
          _isListening = false;
          _errorMessage = 'Không nhận diện được giọng nói (${err.errorMsg}).';
          notifyListeners();
        },
      );
    } catch (_) {
      _speechAvailable = false;
    }
    notifyListeners();
  }

  void toggleTts() {
    _ttsEnabled = !_ttsEnabled;
    if (!_ttsEnabled) {
      stopSpeaking();
    }
    notifyListeners();
  }

  Future<void> stopSpeaking() async {
    try {
      await _tts.stop();
    } catch (_) {}
    _isSpeaking = false;
    notifyListeners();
  }

  /// Strictly speaks ONLY backend-authorized `spokenText` from VoiceQueryResponse.
  Future<void> speakScopedResponse(VoiceQueryResponse response) async {
    if (!_ttsEnabled || response.spokenText.trim().isEmpty) return;
    await init();
    try {
      await _tts.stop();
      await _tts.speak(response.spokenText);
    } catch (_) {
      _isSpeaking = false;
      notifyListeners();
    }
  }

  Future<void> startListening({required ValueChanged<String> onFinalResult}) async {
    await init();
    await stopSpeaking();
    _errorMessage = null;
    _partialTranscript = '';

    if (!_speechAvailable) {
      _errorMessage = 'Thiết bị chưa hỗ trợ nhận diện giọng nói hoặc chưa cấp quyền Micro.';
      notifyListeners();
      return;
    }

    _isListening = true;
    notifyListeners();

    await _stt.listen(
      localeId: 'vi_VN',
      listenFor: const Duration(seconds: 15),
      pauseFor: const Duration(seconds: 3),
      onResult: (result) {
        _partialTranscript = result.recognizedWords;
        notifyListeners();
        if (result.finalResult && result.recognizedWords.trim().isNotEmpty) {
          _isListening = false;
          notifyListeners();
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
    notifyListeners();
  }

  @override
  void dispose() {
    _stt.cancel();
    _tts.stop();
    super.dispose();
  }
}
