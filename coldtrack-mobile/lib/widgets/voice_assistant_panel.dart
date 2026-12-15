import 'package:flutter/material.dart';
import '../core/temperature_rules.dart';
import '../models/coldtrack_models.dart';
import '../services/api_service.dart';
import '../services/voice_service.dart';

class VoiceAssistantPanel extends StatefulWidget {
  const VoiceAssistantPanel({
    super.key,
    required this.api,
    required this.voice,
    required this.scopeLabel,
    required this.suggestions,
    this.tripId,
    this.shipmentId,
    this.onActionCompleted,
    this.onUseTemperature,
  });

  final ApiService api;
  final VoiceService voice;
  final String scopeLabel;
  final List<String> suggestions;
  final String? tripId;
  final String? shipmentId;
  final Future<void> Function()? onActionCompleted;
  final ValueChanged<TemperatureRecommendation>? onUseTemperature;

  @override
  State<VoiceAssistantPanel> createState() => _VoiceAssistantPanelState();
}

class _VoiceAssistantPanelState extends State<VoiceAssistantPanel> {
  final TextEditingController _textController = TextEditingController();
  bool _showKeyboard = true;
  final _history = <({String question, VoiceQueryResponse answer})>[];
  String? _contextDevice;

  String _source(String value) => switch (value) {
    'gemini' => 'Gemini',
    'groq' => 'Groq',
    'ollama' => 'Ollama',
    'local_fallback' => 'Chế độ dự phòng',
    _ => 'Xử lý tại máy chủ',
  };
  bool _loading = false;
  bool _confirmingAction = false;
  String? _lastTranscript;
  VoiceQueryResponse? _response;
  String? _errorText;

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _submitQuery(String text) async {
    final trimmed = text.trim();
    if (trimmed.isEmpty || _loading || _confirmingAction) return;
    final contextCargo = _response?.contextCargo;
    setState(() {
      _loading = true;
      _errorText = null;
      if (_response != null && _lastTranscript != null) {
        _history.add((question: _lastTranscript!, answer: _response!));
        if (_history.length > 10) _history.removeAt(0);
      }
      _response = null;
      _lastTranscript = trimmed;
    });
    try {
      final res = await widget.api.sendVoiceQuery(
        trimmed,
        tripId: widget.tripId,
        shipmentId: widget.shipmentId,
        contextDeviceCode: _contextDevice,
        contextCargo: contextCargo,
      );
      if (!mounted) return;
      setState(() {
        _response = res;
        _contextDevice = res.contextDeviceCode;
      });
      await widget.voice.speakScopedResponse(res);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorText = e.toString();
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  Future<void> _executePendingAction(PendingVoiceAction action) async {
    if (_confirmingAction) return;
    setState(() => _confirmingAction = true);
    try {
      if (action.type == 'add_trip_note') {
        await widget.api.updateTripNotes(
          tripId: action.payload['trip_id']?.toString() ?? '',
          notes: action.payload['driver_notes']?.toString() ?? '',
          tripVersion: (action.payload['version'] as num?)?.toInt() ?? 1,
        );
      } else if (action.type == 'acknowledge_alert') {
        await widget.api.acknowledgeAlert(
          alertId: action.payload['alert_id']?.toString() ?? '',
          alertVersion: (action.payload['version'] as num?)?.toInt() ?? 1,
        );
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã thực hiện xác nhận thành công.')),
      );
      setState(() {
        _response = VoiceQueryResponse(
          allowed: true,
          roleCode: _response?.roleCode ?? '',
          scopeLabel: _response?.scopeLabel ?? widget.scopeLabel,
          intent: _response?.intent ?? '',
          classifier: _response?.classifier ?? 'local',
          displayText: 'Đã lưu xác nhận thành công.',
          spokenText: 'Đã lưu xác nhận thành công.',
          suggestions: _response?.suggestions ?? widget.suggestions,
          pendingAction: null,
        );
      });
      await widget.voice.speakScopedResponse(_response!);
      if (widget.onActionCompleted != null) {
        await widget.onActionCompleted!();
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    } finally {
      if (mounted) setState(() => _confirmingAction = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.voice,
      builder: (context, _) {
        final listening = widget.voice.isListening;
        final speaking = widget.voice.isSpeaking;
        final suggestions = _response?.suggestions ?? widget.suggestions;
        final range = _response?.temperatureRecommendation;

        return Card(
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: Color(0xFFE2E8F0)),
          ),
          color: Colors.white,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFFE0F2FE),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.verified_user, size: 14, color: Color(0xFF0284C7)),
                          const SizedBox(width: 6),
                          Flexible(child: Text(
                            widget.scopeLabel,
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFF0369A1),
                            ),
                          )),
                        ],
                      ),
                    )),
                    if (_lastTranscript != null)
                      IconButton(
                        tooltip: 'Cuộc trò chuyện mới',
                        onPressed: _loading || _confirmingAction || listening ? null : () {
                          widget.voice.stopSpeaking();
                          setState(() {
                            _history.clear();
                            _lastTranscript = null;
                            _response = null;
                            _contextDevice = null;
                            _errorText = null;
                            _textController.clear();
                          });
                        },
                        icon: const Icon(Icons.refresh),
                      ),
                    IconButton(
                      tooltip: widget.voice.ttsEnabled ? 'Tắt đọc TTS' : 'Bật đọc TTS',
                      onPressed: widget.voice.toggleTts,
                      icon: Icon(
                        widget.voice.ttsEnabled ? Icons.volume_up : Icons.volume_off,
                        color: const Color(0xFF475569),
                        size: 20,
                      ),
                    ),
                    IconButton(
                      tooltip: 'Nhập chữ',
                      onPressed: () => setState(() => _showKeyboard = !_showKeyboard),
                      icon: Icon(
                        _showKeyboard ? Icons.keyboard_hide : Icons.keyboard,
                        color: const Color(0xFF475569),
                        size: 20,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (_history.isNotEmpty)
                  ExpansionTile(
                    title: Text('Tin nhắn trước (${_history.length})'),
                    tilePadding: EdgeInsets.zero,
                    children: [
                      for (final turn in _history)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(turn.question),
                          subtitle: Text('${_source(turn.answer.classifier)}\n${turn.answer.displayText}'),
                        ),
                    ],
                  ),
                if (_lastTranscript != null) ...[
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      'Bạn hỏi: "$_lastTranscript"',
                      style: const TextStyle(fontSize: 13, color: Color(0xFF334155), fontStyle: FontStyle.italic),
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
                if (listening && widget.voice.partialTranscript.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      'Đang nghe: ${widget.voice.partialTranscript}',
                      style: const TextStyle(fontSize: 13, color: Color(0xFF0284C7)),
                    ),
                  ),
                if (_errorText != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(_errorText!, style: const TextStyle(fontSize: 13, color: Color(0xFFDC2626))),
                  ),
                if (widget.voice.errorMessage != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(widget.voice.errorMessage!, style: const TextStyle(fontSize: 13, color: Color(0xFFEA580C))),
                  ),
                if (_response != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: _response!.allowed ? const Color(0xFFF0FDF4) : const Color(0xFFFEF2F2),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: _response!.allowed ? const Color(0xFFBBF7D0) : const Color(0xFFFECACA),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              _response!.allowed ? Icons.record_voice_over : Icons.lock_outline,
                              size: 16,
                              color: _response!.allowed ? const Color(0xFF16A34A) : const Color(0xFFDC2626),
                            ),
                            const SizedBox(width: 6),
                            Expanded(child: Text(
                              _source(_response!.classifier),
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: _response!.allowed ? const Color(0xFF15803D) : const Color(0xFFB91C1C),
                              ),
                            )),
                            if (speaking)
                              TextButton.icon(
                                onPressed: widget.voice.stopSpeaking,
                                icon: const Icon(Icons.stop_circle_outlined, size: 16),
                                label: const Text('Dừng đọc', style: TextStyle(fontSize: 12)),
                              )
                            else
                              IconButton(
                                tooltip: 'Nghe lại',
                                onPressed: () => widget.voice.speakScopedResponse(_response!),
                                icon: const Icon(Icons.replay, size: 18, color: Color(0xFF475569)),
                              ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _response!.displayText,
                          style: const TextStyle(fontSize: 14, color: Color(0xFF0F172A), height: 1.35),
                        ),
                        if (widget.onUseTemperature != null &&
                            _response!.allowed &&
                            _response!.intent == 'recommend_temperature' &&
                            range != null &&
                            validateThresholdRange(range.min, range.max) == null) ...[
                          const SizedBox(height: 10),
                          FilledButton.icon(
                            onPressed: listening ? null : () => widget.onUseTemperature!(range),
                            icon: const Icon(Icons.check_circle_outline),
                            label: const Text('Điền ngưỡng'),
                          ),
                        ],
                        if (_response!.pendingAction != null) ...[
                          const SizedBox(height: 10),
                          SizedBox(
                            width: double.infinity,
                            child: FilledButton.icon(
                              onPressed: _confirmingAction
                                  ? null
                                  : () => _executePendingAction(_response!.pendingAction!),
                              icon: const Icon(Icons.check_circle_outline, size: 18),
                              label: Text(_response!.pendingAction!.label),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: suggestions
                      .map(
                        (s) => ActionChip(
                          label: Text(s, style: const TextStyle(fontSize: 12)),
                          onPressed: _loading || _confirmingAction || listening ? null : () => _submitQuery(s),
                        ),
                      )
                      .toList(),
                ),
                if (_showKeyboard) ...[
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _textController,
                          enabled: !_loading && !_confirmingAction && !listening,
                          maxLength: 500,
                          decoration: const InputDecoration(
                            hintText: 'Nhập câu hỏi nghiệp vụ...',
                            isDense: true,
                            counterText: '',
                            border: OutlineInputBorder(),
                          ),
                          onSubmitted: (val) {
                            _textController.clear();
                            _submitQuery(val);
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton.filled(
                        onPressed: _loading || _confirmingAction
                            ? null
                            : () {
                                final text = _textController.text;
                                _textController.clear();
                                _submitQuery(text);
                              },
                        icon: const Icon(Icons.send),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 12),
                SizedBox(
                  height: 48,
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: listening ? const Color(0xFFDC2626) : const Color(0xFF0284C7),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: _loading || _confirmingAction
                        ? null
                        : () {
                            if (listening) {
                              widget.voice.stopListening();
                            } else {
                              widget.voice.startListening(onFinalResult: _submitQuery);
                            }
                          },
                    icon: _loading
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : Icon(listening ? Icons.stop : Icons.mic),
                    label: Text(
                      _loading
                          ? 'Đang xử lý...'
                          : listening
                              ? 'Đang nghe... Chạm để dừng'
                              : 'Nhấn để nói với Trợ lý',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
