import 'dart:async';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:coldtrack_mobile/models/coldtrack_models.dart';
import 'package:coldtrack_mobile/services/voice_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('flutter_tts');
  final calls = <MethodCall>[];
  late List<Map<String, String>> voices;
  late VoiceService service;
  var languageResult = 1;
  var voiceResult = 1;
  Completer<void>? voiceDelay;
  final response = VoiceQueryResponse(
    allowed: true, roleCode: 'admin', scopeLabel: 'Điều phối',
    intent: 'recommend_temperature', classifier: 'local',
    displayText: 'Không đọc nội dung hiển thị này',
    spokenText: 'Tôm đông lạnh từ âm 22 đến âm 18 độ C.', suggestions: [],
  );

  setUp(() {
    calls.clear();
    voices = [
      {'name': 'English', 'locale': 'en-US'},
      {'name': 'Vietnamese', 'locale': 'vi-VN'},
    ];
    languageResult = 1;
    voiceResult = 1;
    voiceDelay = null;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(channel, (call) async {
      calls.add(call);
      switch (call.method) {
        case 'getVoices':
          if (voiceDelay != null) await voiceDelay!.future;
          return voices;
        case 'isLanguageAvailable': return true;
        case 'setLanguage': return languageResult;
        case 'setVoice': return voiceResult;
        default: return 1;
      }
    });
    service = VoiceService();
  });

  tearDown(() async {
    await service.stopSpeaking();
    service.dispose();
    await Future<void>.delayed(Duration.zero);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(channel, null);
  });

  test('selects Vietnamese explicitly and reads only spokenText even without microphone support', () async {
    await service.speakScopedResponse(response);
    expect(calls.where((c) => c.method == 'setLanguage').single.arguments, 'vi-VN');
    expect(calls.where((c) => c.method == 'setVoice').single.arguments, {'name': 'Vietnamese', 'locale': 'vi-VN'});
    final speak = calls.where((c) => c.method == 'speak').single;
    expect(speak.arguments.toString(), contains(response.spokenText));
    expect(speak.arguments.toString(), isNot(contains(response.displayText)));
    expect(service.errorMessage, isNull);
  });

  test('does not fall back to English and can retry after installing Vietnamese', () async {
    voices.removeLast();
    await service.speakScopedResponse(response);
    expect(calls.where((c) => c.method == 'speak'), isEmpty);
    expect(service.errorMessage, contains('chưa có giọng đọc tiếng Việt'));
    voices.add({'name': 'Vietnamese', 'locale': 'vi-VN'});
    await service.speakScopedResponse(response);
    expect(calls.where((c) => c.method == 'speak'), hasLength(1));
    expect(service.errorMessage, isNull);
  });

  test('does not speak when the TTS engine rejects Vietnamese language or voice', () async {
    languageResult = 0;
    await service.speakScopedResponse(response);
    expect(calls.where((c) => c.method == 'speak'), isEmpty);
    languageResult = 1;
    voiceResult = 0;
    await service.speakScopedResponse(response);
    expect(calls.where((c) => c.method == 'speak'), isEmpty);
    expect(service.errorMessage, contains('tiếng Việt'));
  });

  test('turning off TTS while voices are loading prevents delayed playback', () async {
    voiceDelay = Completer<void>();
    final speaking = service.speakScopedResponse(response);
    await Future<void>.delayed(Duration.zero);
    service.toggleTts();
    voiceDelay!.complete();
    await speaking;
    expect(calls.where((c) => c.method == 'speak'), isEmpty);
  });
}
