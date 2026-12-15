import 'dart:async';
import 'package:flutter/material.dart';
import '../core/temperature_rules.dart';
import '../models/coldtrack_models.dart';
import '../services/api_service.dart';
import '../services/voice_service.dart';
import '../widgets/thermal_bar.dart';
import '../widgets/voice_assistant_panel.dart';

class ManagerThresholdScreen extends StatefulWidget {
  const ManagerThresholdScreen({
    super.key,
    required this.api,
    required this.trip,
    required this.issuerName,
    this.voice,
    this.initialHistory,
  });

  final ApiService api;
  final ManagedTripItem trip;
  final String issuerName;
  final VoiceService? voice;
  final List<TemperatureConfigVersion>? initialHistory;

  @override
  State<ManagerThresholdScreen> createState() => _ManagerThresholdScreenState();
}

class _ManagerThresholdScreenState extends State<ManagerThresholdScreen> {
  late double _targetMin;
  late double _targetMax;
  late int _tripVersion;
  int? _deviceConfigVersionNo;
  String _deviceConnState = 'offline';
  List<TemperatureConfigVersion> _history = const [];
  bool _loadingHistory = true;
  bool _submitting = false;

  String? _activeCommandId;
  int? _pendingVersionNo;
  DeviceCommandStatus? _commandStatus;
  Timer? _pollTimer;
  int _remainingSeconds = 0;

  @override
  void initState() {
    super.initState();
    _targetMin = widget.trip.targetMin.clamp(-25.0, 24.0);
    _targetMax = widget.trip.targetMax.clamp(-23.0, 26.0);
    if (_targetMax - _targetMin < 2.0) {
      _targetMin = -20.0;
      _targetMax = -18.0;
    }
    _tripVersion = widget.trip.version;
    _deviceConfigVersionNo = widget.trip.deviceConfigVersionNo;
    _deviceConnState = widget.trip.connectionState;

    if (widget.initialHistory != null) {
      _history = widget.initialHistory!;
      _loadingHistory = false;
    } else {
      _loadHistory();
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    setState(() => _loadingHistory = true);
    try {
      final list = await widget.api.listTemperatureConfigs(widget.trip.tripId);
      final latest = await widget.api.getDeviceLatestState(widget.trip.deviceId);
      if (!mounted) return;
      setState(() {
        _history = list.reversed.toList();
        _deviceConfigVersionNo = latest.configVersionNo ?? _deviceConfigVersionNo;
        _deviceConnState = latest.connectionState ?? _deviceConnState;
        _loadingHistory = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loadingHistory = false);
    }
  }

  int get _nextVersionNo {
    if (_history.isEmpty) {
      return (widget.trip.serverConfigVersionNo ?? 0) + 1;
    }
    final maxNo = _history.map((e) => e.configVersionNo).reduce((a, b) => a > b ? a : b);
    return maxNo + 1;
  }

  TemperatureConfigVersion? get _currentActiveConfig {
    for (final item in _history) {
      if (item.status != 'superseded') return item;
    }
    return null;
  }

  void _stepMin(double delta) {
    final next = ((_targetMin + delta) * 2).round() / 2;
    if (next >= -25.0 && next <= _targetMax - 2.0) {
      setState(() => _targetMin = next);
    }
  }

  void _stepMax(double delta) {
    final next = ((_targetMax + delta) * 2).round() / 2;
    if (next <= 26.0 && next >= _targetMin + 2.0) {
      setState(() => _targetMax = next);
    }
  }

  Future<void> _openConfirmationSheet() async {
    final validation = validateThresholdRange(_targetMin, _targetMax);
    if (validation != null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(validation)));
      return;
    }

    final nextVer = _nextVersionNo;
    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(Icons.verified_outlined, color: Color(0xFF0284C7)),
                const SizedBox(width: 8),
                Text(
                  'Xác nhận ban hành phiên bản v$nextVer',
                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                ),
              ],
            ),
            const SizedBox(height: 12),
            _confirmRow('Mã lô / Chuyến', widget.trip.tripCode),
            _confirmRow('Thiết bị giám sát', widget.trip.deviceCode),
            _confirmRow('Dải cũ', formatRangeVi(widget.trip.targetMin, widget.trip.targetMax)),
            _confirmRow('Dải mới (v$nextVer)', formatRangeVi(_targetMin, _targetMax)),
            _confirmRow('Người ban hành', widget.issuerName),
            _confirmRow('Thời hạn xác nhận ACK', '30 giây'),
            const SizedBox(height: 10),
            const Text(
              'Phiên bản ngưỡng cũ sẽ chuyển sang trạng thái "Đã thay thế" và hệ thống sẽ gửi lệnh cấu hình mới xuống thiết bị.',
              style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.pop(ctx, false),
                    child: const Text('Hủy'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton(
                    style: FilledButton.styleFrom(backgroundColor: const Color(0xFF0284C7)),
                    onPressed: () => Navigator.pop(ctx, true),
                    child: const Text('Xác nhận ban hành'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );

    if (confirmed == true) {
      await _submitConfig();
    }
  }

  Widget _confirmRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(label, style: const TextStyle(fontSize: 13, color: Color(0xFF64748B))),
          const Spacer(),
          Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
        ],
      ),
    );
  }

  Future<void> _submitConfig() async {
    setState(() => _submitting = true);
    try {
      final result = await widget.api.createTemperatureConfig(
        tripId: widget.trip.tripId,
        targetMin: _targetMin,
        targetMax: _targetMax,
        tripVersion: _tripVersion,
      );
      if (!mounted) return;
      setState(() {
        _activeCommandId = result.commandId;
        _pendingVersionNo = result.config.configVersionNo;
        _commandStatus = DeviceCommandStatus(
          commandId: result.commandId,
          status: 'queued',
          acks: const [],
        );
        _remainingSeconds = 30;
        _submitting = false;
      });
      _startCommandPolling(result.commandId);
      await _loadHistory();
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  void _startCommandPolling(String commandId) {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(seconds: 2), (timer) async {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() {
        if (_remainingSeconds > 0) _remainingSeconds = (_remainingSeconds - 2).clamp(0, 30);
      });
      try {
        final cmd = await widget.api.getDeviceCommand(commandId);
        final latest = await widget.api.getDeviceLatestState(widget.trip.deviceId);
        if (!mounted) return;
        setState(() {
          _commandStatus = cmd;
          _deviceConfigVersionNo = latest.configVersionNo ?? _deviceConfigVersionNo;
          _deviceConnState = latest.connectionState ?? _deviceConnState;
        });
        final terminal = const {'acked_applied', 'acked_rejected', 'timed_out', 'failed'}.contains(cmd.status);
        final telemetryMatched = _pendingVersionNo != null && latest.configVersionNo == _pendingVersionNo;
        if ((terminal && telemetryMatched) ||
            const {'acked_rejected', 'timed_out', 'failed'}.contains(cmd.status) ||
            timer.tick >= 18) {
          timer.cancel();
          await _loadHistory();
        }
      } catch (_) {}
    });
  }

  @override
  Widget build(BuildContext context) {
    final validationError = validateThresholdRange(_targetMin, _targetMax);
    final activeCfg = _currentActiveConfig;
    final serverVer = activeCfg?.configVersionNo ?? widget.trip.serverConfigVersionNo;
    final inSync = serverVer != null && serverVer == _deviceConfigVersionNo;

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F172A),
        foregroundColor: Colors.white,
        title: Text('Ngưỡng nhiệt ${widget.trip.tripCode}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        actions: [
          IconButton(tooltip: 'Làm mới', onPressed: _loadHistory, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          _buildSyncCard(serverVer, inSync),
          const SizedBox(height: 12),
          _buildEditorCard(validationError),
          if (_activeCommandId != null && _commandStatus != null) ...[
            const SizedBox(height: 12),
            _buildAckStepperCard(),
          ],
          const SizedBox(height: 12),
          _buildHistoryCard(),
        ],
      ),
    );
  }

  Widget _buildSyncCard(int? serverVer, bool inSync) {
    final online = _deviceConnState == 'online';
    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  '${widget.trip.productType} • ${widget.trip.deviceCode}',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                ),
                const Spacer(),
                Text(
                  online ? 'Trực tuyến' : 'Ngoại tuyến',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: online ? const Color(0xFF16A34A) : const Color(0xFF64748B),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: _versionBadge(
                    'Phiên bản máy chủ',
                    serverVer != null ? 'v$serverVer' : 'Chưa có',
                    const Color(0xFFE0F2FE),
                    const Color(0xFF0369A1),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _versionBadge(
                    'Thiết bị đang chạy',
                    _deviceConfigVersionNo != null ? 'v$_deviceConfigVersionNo' : 'Chưa rõ',
                    inSync ? const Color(0xFFDCFCE7) : const Color(0xFFFEF3C7),
                    inSync ? const Color(0xFF15803D) : const Color(0xFFB45309),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _versionBadge(String label, String value, Color bg, Color fg) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: TextStyle(fontSize: 11, color: fg)),
          const SizedBox(height: 2),
          Text(value, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: fg)),
        ],
      ),
    );
  }

  Future<void> _askTemperature(VoiceService voice) async {
    final range = await showModalBottomSheet<TemperatureRecommendation>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(12, 12, 12, MediaQuery.of(ctx).viewInsets.bottom + 16),
        child: VoiceAssistantPanel(
          api: widget.api,
          voice: voice,
          scopeLabel: 'Nhiệt độ theo loại hàng',
          suggestions: ['Gợi ý nhiệt độ cho ${widget.trip.productType}'],
          onUseTemperature: (value) => Navigator.pop(ctx, value),
        ),
      ),
    );
    if (!mounted || range == null || _submitting) return;
    setState(() {
      _targetMin = range.min;
      _targetMax = range.max;
    });
  }

  Widget _buildEditorCard(String? validationError) {
    final nextVer = _nextVersionNo;
    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Thiết lập phiên bản mới (v$nextVer)',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
            ),
            const SizedBox(height: 4),
            const Text(
              'Từ -25°C đến 26°C • Bước 0,5°C • Độ rộng tối thiểu 2°C',
              style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
            const SizedBox(height: 12),
            if (widget.voice != null)
              OutlinedButton.icon(
                onPressed: _submitting ? null : () => _askTemperature(widget.voice!),
                icon: const Icon(Icons.chat_outlined),
                label: const Text('Hỏi AI về nhiệt độ'),
              ),
            Wrap(
              spacing: 8,
              children: [
                for (final preset in temperaturePresets)
                  ChoiceChip(
                    label: Text('${preset.name} (${preset.min.toInt()}°C → ${preset.max.toInt()}°C)'),
                    selected: _targetMin == preset.min && _targetMax == preset.max,
                    onSelected: _submitting ? null : (_) {
                      setState(() {
                        _targetMin = preset.min;
                        _targetMax = preset.max;
                      });
                    },
                  ),
              ],
            ),
            RangeSlider(
              values: RangeValues(_targetMin, _targetMax),
              min: -25.0,
              max: 26.0,
              divisions: 102,
              activeColor: const Color(0xFF0284C7),
              labels: RangeLabels(formatTempVi(_targetMin), formatTempVi(_targetMax)),
              onChanged: (values) {
                final minRounded = (values.start * 2).round() / 2;
                final maxRounded = (values.end * 2).round() / 2;
                setState(() {
                  _targetMin = minRounded;
                  _targetMax = maxRounded;
                });
              },
            ),
            Row(
              children: [
                Expanded(child: _stepperBox('Ngưỡng thấp', _targetMin, () => _stepMin(-0.5), () => _stepMin(0.5))),
                const SizedBox(width: 10),
                Expanded(child: _stepperBox('Ngưỡng cao', _targetMax, () => _stepMax(-0.5), () => _stepMax(0.5))),
              ],
            ),
            if (validationError != null) ...[
              const SizedBox(height: 8),
              Text(validationError, style: const TextStyle(fontSize: 12, color: Color(0xFFDC2626), fontWeight: FontWeight.w600)),
            ],
            const SizedBox(height: 12),
            ThermalBar(targetMin: _targetMin, targetMax: _targetMax, currentTemp: widget.trip.temperatureC),
            const SizedBox(height: 14),
            SizedBox(
              height: 48,
              child: FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF0284C7),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                onPressed: (_submitting || validationError != null) ? null : _openConfirmationSheet,
                icon: _submitting
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.send_and_archive_outlined),
                label: Text(
                  _submitting ? 'Đang gửi...' : 'Thiết lập & Xác nhận phiên bản v$nextVer',
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _stepperBox(String label, double value, VoidCallback onMinus, VoidCallback onPlus) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        children: [
          Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              IconButton(onPressed: onMinus, icon: const Icon(Icons.remove_circle_outline, size: 20)),
              Text(formatTempVi(value), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
              IconButton(onPressed: onPlus, icon: const Icon(Icons.add_circle_outline, size: 20)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildAckStepperCard() {
    final cmd = _commandStatus!;
    final st = cmd.status;
    final step1 = true;
    final step2 = const {'sent', 'acked_applied', 'acked_rejected'}.contains(st);
    final step3 = st == 'acked_applied';
    final step4 = _pendingVersionNo != null && _deviceConfigVersionNo == _pendingVersionNo;
    final failed = const {'acked_rejected', 'timed_out', 'failed'}.contains(st);

    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: failed ? const Color(0xFFFECACA) : const Color(0xFFBAE6FD)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  'Xác nhận từ thiết bị (v${_pendingVersionNo ?? ''})',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
                const Spacer(),
                if (!failed && !step4 && _remainingSeconds > 0)
                  Text('${_remainingSeconds}s', style: const TextStyle(fontSize: 12, color: Color(0xFF0284C7), fontWeight: FontWeight.w700)),
              ],
            ),
            const SizedBox(height: 8),
            _stepRow('1. Đã duyệt & cấp phiên bản', step1, false),
            _stepRow('2. Đã gửi lệnh xuống thiết bị', step2, false),
            _stepRow('3. Thiết bị xác nhận áp dụng (ACK)', step3, failed),
            _stepRow('4. Telemetry xác thực đang chạy phiên bản mới', step4, false),
            if (failed) ...[
              const SizedBox(height: 6),
              Text(
                '${commandStatusVi(st)}${cmd.failureReason != null ? ': ${commandFailureReasonVi(cmd.failureReason)}' : ''}',
                style: const TextStyle(fontSize: 12, color: Color(0xFFDC2626), fontWeight: FontWeight.w600),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _stepRow(String label, bool done, bool error) {
    final icon = error
        ? Icons.cancel
        : done
            ? Icons.check_circle
            : Icons.radio_button_unchecked;
    final color = error
        ? const Color(0xFFDC2626)
        : done
            ? const Color(0xFF16A34A)
            : const Color(0xFF94A3B8);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Icon(icon, size: 18, color: color),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              label,
              style: TextStyle(fontSize: 13, color: done || error ? const Color(0xFF0F172A) : const Color(0xFF64748B)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHistoryCard() {
    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Lịch sử phiên bản ngưỡng',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
            ),
            const SizedBox(height: 8),
            if (_loadingHistory)
              const Center(child: Padding(padding: EdgeInsets.all(12), child: CircularProgressIndicator()))
            else if (_history.isEmpty)
              const Text('Chưa có phiên bản ngưỡng nào được ban hành.', style: TextStyle(fontSize: 13, color: Color(0xFF64748B)))
            else
              ..._history.map((item) => Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              'Phiên bản v${item.configVersionNo}',
                              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                            ),
                            const Spacer(),
                            Text(
                              configStatusVi(item.status),
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: item.status == 'applied'
                                    ? const Color(0xFF16A34A)
                                    : item.status == 'failed'
                                        ? const Color(0xFFDC2626)
                                        : const Color(0xFF64748B),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text('Dải: ${formatRangeVi(item.targetMin, item.targetMax)}', style: const TextStyle(fontSize: 13)),
                        Text('Ban hành: ${formatDateTimeVi(item.issuedAt)}', style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                        if (item.appliedAt != null)
                          Text('Áp dụng: ${formatDateTimeVi(item.appliedAt)}', style: const TextStyle(fontSize: 11, color: Color(0xFF15803D))),
                      ],
                    ),
                  )),
          ],
        ),
      ),
    );
  }
}
