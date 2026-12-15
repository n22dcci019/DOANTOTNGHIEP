import 'package:flutter/material.dart';
import '../core/temperature_rules.dart';
import '../models/coldtrack_models.dart';
import '../services/api_service.dart';
import '../services/voice_service.dart';
import '../widgets/voice_assistant_panel.dart';
import 'manager_threshold_screen.dart';

class ManagerTripsScreen extends StatefulWidget {
  const ManagerTripsScreen({
    super.key,
    required this.api,
    required this.voice,
    required this.onLogout,
    this.initialSummary,
  });

  final ApiService api;
  final VoiceService voice;
  final VoidCallback onLogout;
  final ManagerSummary? initialSummary;

  @override
  State<ManagerTripsScreen> createState() => _ManagerTripsScreenState();
}

class _ManagerTripsScreenState extends State<ManagerTripsScreen> {
  ManagerSummary? _summary;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    if (widget.initialSummary != null) {
      _summary = widget.initialSummary;
      _loading = false;
    } else {
      _load();
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final raw = await widget.api.fetchMySummaryRaw();
      if (!mounted) return;
      setState(() {
        _summary = ManagerSummary.fromJson(raw);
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

  void _openVoiceAssistant() {
    final summary = _summary;
    if (summary == null) return;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(12, 12, 12, MediaQuery.of(ctx).viewInsets.bottom + 16),
        child: SingleChildScrollView(
          child: VoiceAssistantPanel(
            api: widget.api,
            voice: widget.voice,
            scopeLabel: summary.me.scopeLabel,
            suggestions: summary.suggestions,
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final me = _summary?.me;
    final trips = _summary?.trips ?? const <ManagedTripItem>[];

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F172A),
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Quản lý ngưỡng nhiệt độ', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            Text(
              me?.fullName ?? 'Người quản lý',
              style: const TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
            ),
          ],
        ),
        actions: [
          IconButton(tooltip: 'Làm mới', onPressed: _load, icon: const Icon(Icons.refresh)),
          IconButton(tooltip: 'Đăng xuất', onPressed: widget.onLogout, icon: const Icon(Icons.logout)),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _summary == null ? null : _openVoiceAssistant,
        backgroundColor: const Color(0xFF0284C7),
        foregroundColor: Colors.white,
        icon: const Icon(Icons.mic),
        label: const Text('Tra cứu nhanh'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(_error!),
                      const SizedBox(height: 12),
                      FilledButton(onPressed: _load, child: const Text('Thử lại')),
                    ],
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      if (_summary != null)
                        Row(
                          children: [
                            _kpiChip('Chuyến đang quản lý', '${trips.length}', const Color(0xFF0284C7)),
                            const SizedBox(width: 8),
                            _kpiChip('Cảnh báo mở', '${_summary!.openAlertsCount}', const Color(0xFFDC2626)),
                          ],
                        ),
                      const SizedBox(height: 12),
                      if (trips.isEmpty)
                        const Card(
                          elevation: 0,
                          child: Padding(
                            padding: EdgeInsets.all(24),
                            child: Text(
                              'Hiện chưa có chuyến đang vận chuyển hoặc chờ xuất phát.',
                              textAlign: TextAlign.center,
                            ),
                          ),
                        )
                      else
                        ...trips.map((trip) => _buildTripCard(trip, me?.fullName ?? 'Người quản lý')),
                      const SizedBox(height: 72),
                    ],
                  ),
                ),
    );
  }

  Widget _kpiChip(String label, String value, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
            const SizedBox(height: 2),
            Text(value, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: color)),
          ],
        ),
      ),
    );
  }

  Widget _buildTripCard(ManagedTripItem trip, String issuerName) {
    final inSync = trip.serverConfigVersionNo != null &&
        trip.serverConfigVersionNo == trip.deviceConfigVersionNo;

    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 10),
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () async {
          await Navigator.push(
            context,
            MaterialPageRoute<void>(
              builder: (_) => ManagerThresholdScreen(
                api: widget.api,
                voice: widget.voice,
                trip: trip,
                issuerName: issuerName,
              ),
            ),
          );
          if (mounted) _load();
        },
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    trip.tripCode,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: const Color(0xFFE0F2FE),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      trip.statusLabel,
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF0369A1)),
                    ),
                  ),
                  const Spacer(),
                  const Icon(Icons.chevron_right, color: Color(0xFF64748B)),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                '${trip.productType} • Tài xế: ${trip.driverName}',
                style: const TextStyle(fontSize: 13, color: Color(0xFF334155)),
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  Text(
                    'Ngưỡng: ${formatRangeVi(trip.targetMin, trip.targetMax)}',
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF0F172A)),
                  ),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: inSync ? const Color(0xFFDCFCE7) : const Color(0xFFFEF3C7),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      trip.serverConfigVersionNo != null
                          ? (inSync
                              ? 'Đồng bộ v${trip.serverConfigVersionNo}'
                              : 'Máy chủ v${trip.serverConfigVersionNo} / TB ${trip.deviceConfigVersionNo ?? '-'}')
                          : 'Chưa cấp phiên bản',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: inSync ? const Color(0xFF15803D) : const Color(0xFFB45309),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
