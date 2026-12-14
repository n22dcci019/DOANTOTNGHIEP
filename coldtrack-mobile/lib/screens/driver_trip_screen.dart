import 'dart:async';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/temperature_rules.dart';
import '../models/coldtrack_models.dart';
import '../services/api_service.dart';
import '../services/voice_service.dart';
import '../widgets/thermal_bar.dart';
import '../widgets/voice_assistant_panel.dart';

class DriverTripScreen extends StatefulWidget {
  const DriverTripScreen({
    super.key,
    required this.api,
    required this.voice,
    required this.onLogout,
    this.initialSummary,
  });

  final ApiService api;
  final VoiceService voice;
  final VoidCallback onLogout;
  final DriverSummary? initialSummary;

  @override
  State<DriverTripScreen> createState() => _DriverTripScreenState();
}

class _DriverTripScreenState extends State<DriverTripScreen> {
  DriverSummary? _summary;
  bool _loading = true;
  String? _error;
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    if (widget.initialSummary != null) {
      _summary = widget.initialSummary;
      _loading = false;
    } else {
      _load();
      _pollTimer = Timer.periodic(const Duration(seconds: 10), (_) => _load(silent: true));
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final raw = await widget.api.fetchMySummaryRaw();
      if (!mounted) return;
      setState(() {
        _summary = DriverSummary.fromJson(raw);
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _callDispatch(String hotline) async {
    final clean = hotline.replaceAll(' ', '');
    final uri = Uri(scheme: 'tel', path: clean);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Số trực ban điều phối: $hotline')),
      );
    }
  }

  Future<void> _ackAlert(AlertItem alert) async {
    try {
      await widget.api.acknowledgeAlert(alertId: alert.id, alertVersion: alert.version);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã xác nhận tiếp nhận cảnh báo.')),
      );
      await _load(silent: true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final trip = _summary?.activeTrip;
    final me = _summary?.me;

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F172A),
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              trip != null ? 'Chuyến ${trip.tripCode}' : 'Chuyến hiện tại',
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
            ),
            Text(
              me?.fullName ?? 'Tài xế ColdTrack',
              style: const TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
            ),
          ],
        ),
        actions: [
          if (_summary != null)
            IconButton(
              tooltip: 'Gọi trực ban',
              onPressed: () => _callDispatch(_summary!.dispatchHotline),
              icon: const Icon(Icons.phone_in_talk),
            ),
          IconButton(
            tooltip: 'Làm mới',
            onPressed: () => _load(),
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: 'Đăng xuất',
            onPressed: widget.onLogout,
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        FilledButton(onPressed: _load, child: const Text('Thử lại')),
                      ],
                    ),
                  ),
                )
              : RefreshIndicator(
                  onRefresh: () => _load(),
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      if (trip == null)
                        _buildEmptyTrip()
                      else ...[
                        _buildHeroCard(trip),
                        const SizedBox(height: 12),
                        _buildSensorGrid(trip),
                        if (trip.alerts.isNotEmpty) ...[
                          const SizedBox(height: 12),
                          _buildAlertCard(trip.alerts.first),
                        ],
                        const SizedBox(height: 12),
                        _buildShipmentInfoCard(trip),
                      ],
                      const SizedBox(height: 14),
                      VoiceAssistantPanel(
                        api: widget.api,
                        voice: widget.voice,
                        scopeLabel: me?.scopeLabel ?? 'Phạm vi cá nhân • Tài xế',
                        suggestions: _summary?.suggestions ?? const ['Kiểm tra nhiệt độ', 'Có cảnh báo gì không?'],
                        tripId: trip?.tripId,
                        onActionCompleted: () => _load(silent: true),
                      ),
                    ],
                  ),
                ),
    );
  }

  Widget _buildEmptyTrip() {
    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: const Padding(
        padding: EdgeInsets.all(20),
        child: Column(
          children: [
            Icon(Icons.local_shipping_outlined, size: 40, color: Color(0xFF94A3B8)),
            SizedBox(height: 10),
            Text(
              'Bạn chưa có chuyến đang vận chuyển được phân công.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Color(0xFF0F172A)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeroCard(DriverTripDetail trip) {
    final temp = trip.temperatureC;
    final thermal = temp != null ? trangThaiNhietDo(temp, trip.targetMin, trip.targetMax) : null;
    final isOnline = trip.connectionState == 'online';

    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFFE0F2FE),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    trip.statusLabel,
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF0369A1)),
                  ),
                ),
                const Spacer(),
                Icon(Icons.circle, size: 10, color: isOnline ? const Color(0xFF16A34A) : const Color(0xFF94A3B8)),
                const SizedBox(width: 6),
                Text(
                  '${trip.deviceCode} • ${isOnline ? 'Trực tuyến' : 'Ngoại tuyến'}',
                  style: const TextStyle(fontSize: 12, color: Color(0xFF475569), fontWeight: FontWeight.w500),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Text(
                  formatTempVi(temp),
                  style: const TextStyle(fontSize: 36, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
                ),
                const Spacer(),
                if (thermal != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: thermal.backgroundColor,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      thermal.labelVi,
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: thermal.color),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'Ngưỡng đang áp dụng: ${formatRangeVi(trip.targetMin, trip.targetMax)}'
              '${trip.configVersionNo != null ? ' • Phiên bản v${trip.configVersionNo}' : ''}',
              style: const TextStyle(fontSize: 13, color: Color(0xFF475569)),
            ),
            const SizedBox(height: 12),
            ThermalBar(targetMin: trip.targetMin, targetMax: trip.targetMax, currentTemp: temp),
          ],
        ),
      ),
    );
  }

  String _formatUltrasonicLabel(String? status, double? distanceCm) {
    if (status == 'ok') {
      if (distanceCm != null) {
        return 'Tốt (${distanceCm.toStringAsFixed(1).replaceAll('.', ',')} cm)';
      }
      return 'Hoạt động tốt';
    }
    switch (status) {
      case 'no_echo_or_disconnected':
        return 'Mất tín hiệu';
      case 'out_of_range':
        return 'Ngoài phạm vi';
      case 'non_finite':
        return 'Lỗi dữ liệu';
      case 'not_sampled':
        return 'Chưa lấy mẫu';
      default:
        return 'Chưa có';
    }
  }

  Widget _buildSensorGrid(DriverTripDetail trip) {
    final doorLabel = trip.doorOpen == true
        ? 'Đang mở'
        : trip.doorOpen == false
            ? 'Đã đóng'
            : 'Chưa rõ';
    final doorColor = trip.doorOpen == true
        ? const Color(0xFFDC2626)
        : trip.doorOpen == false
            ? const Color(0xFF16A34A)
            : const Color(0xFF0284C7);
    final doorCountLabel = 'Mở ${trip.doorOpenCount} · Đóng ${trip.doorCloseCount}';
    final ultrasonicLabel = _formatUltrasonicLabel(trip.doorSensorStatus, trip.doorDistanceCm);
    final ultrasonicColor = trip.doorSensorStatus == 'ok'
        ? const Color(0xFF16A34A)
        : trip.doorSensorStatus != null
            ? const Color(0xFFDC2626)
            : const Color(0xFF0284C7);
    final humidityLabel = trip.humidityPct != null ? '${trip.humidityPct!.toStringAsFixed(1)}%' : 'Chưa có';
    final coolingLabel = trip.controlMode == 'manual_off' ? 'Tắt thủ công' : 'Tự động';
    final updatedLabel = formatTimeShortVi(trip.lastReceivedAt);

    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisSpacing: 10,
      mainAxisSpacing: 10,
      childAspectRatio: 2.2,
      children: [
        _metricTile(Icons.door_sliding_outlined, 'Cửa thùng', doorLabel, iconColor: doorColor),
        _metricTile(Icons.swap_horiz, 'Đóng / mở cửa', doorCountLabel, iconColor: const Color(0xFF7C3AED)),
        _metricTile(Icons.sensors, 'Cảm biến siêu âm', ultrasonicLabel, iconColor: ultrasonicColor),
        _metricTile(Icons.water_drop_outlined, 'Độ ẩm', humidityLabel),
        _metricTile(Icons.ac_unit, 'Máy lạnh', coolingLabel),
        _metricTile(Icons.schedule, 'Cập nhật lúc', updatedLabel),
      ],
    );
  }

  Widget _metricTile(
    IconData icon,
    String label,
    String value, {
    Color iconColor = const Color(0xFF0284C7),
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        children: [
          Icon(icon, size: 20, color: iconColor),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAlertCard(AlertItem alert) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFFEF2F2),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFFECACA)),
      ),
      child: Row(
        children: [
          const Icon(Icons.warning_amber_rounded, color: Color(0xFFDC2626)),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(alert.title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF991B1B))),
                Text(
                  alert.status == 'open' ? 'Chờ xác nhận đã nhận' : 'Đã tiếp nhận',
                  style: const TextStyle(fontSize: 12, color: Color(0xFFB91C1C)),
                ),
              ],
            ),
          ),
          if (alert.status == 'open')
            TextButton(
              onPressed: () => _ackAlert(alert),
              child: const Text('Xác nhận'),
            ),
        ],
      ),
    );
  }

  Widget _buildShipmentInfoCard(DriverTripDetail trip) {
    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Hàng hóa: ${trip.productType}',
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: Color(0xFF0F172A)),
            ),
            if (trip.vehiclePlate != null) ...[
              const SizedBox(height: 4),
              Text('Phương tiện: ${trip.vehiclePlate}', style: const TextStyle(fontSize: 13, color: Color(0xFF475569))),
            ],
            if (trip.driverNotes != null && trip.driverNotes!.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text('Ghi chú chuyến: ${trip.driverNotes}', style: const TextStyle(fontSize: 13, color: Color(0xFF475569))),
            ],
            if (trip.status == 'scheduled') ...[
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: (trip.configVersionNo != null && trip.deviceConfigVersionNo != trip.configVersionNo)
                      ? null
                      : () async {
                          try {
                            await widget.api.departTrip(tripId: trip.tripId, tripVersion: trip.version);
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Đã xác nhận bắt đầu khởi hành.')),
                            );
                            await _load(silent: true);
                          } catch (e) {
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
                          }
                        },
                  icon: const Icon(Icons.play_arrow),
                  label: const Text('Bắt đầu khởi hành'),
                ),
              ),
              if (trip.configVersionNo != null && trip.deviceConfigVersionNo != trip.configVersionNo)
                const Padding(
                  padding: EdgeInsets.only(top: 6),
                  child: Text(
                    'Thiết bị chưa đồng bộ phiên bản ngưỡng mới nhất.',
                    style: TextStyle(fontSize: 12, color: Color(0xFFD97706)),
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
