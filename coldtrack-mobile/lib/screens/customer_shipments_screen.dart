import 'package:flutter/material.dart';
import '../core/temperature_rules.dart';
import '../models/coldtrack_models.dart';
import '../services/api_service.dart';
import '../services/voice_service.dart';
import '../widgets/voice_assistant_panel.dart';

class CustomerShipmentsScreen extends StatefulWidget {
  const CustomerShipmentsScreen({
    super.key,
    required this.api,
    required this.voice,
    required this.onLogout,
    this.initialSummary,
  });

  final ApiService api;
  final VoiceService voice;
  final VoidCallback onLogout;
  final CustomerSummary? initialSummary;

  @override
  State<CustomerShipmentsScreen> createState() => _CustomerShipmentsScreenState();
}

class _CustomerShipmentsScreenState extends State<CustomerShipmentsScreen> {
  CustomerSummary? _summary;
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
        _summary = CustomerSummary.fromJson(raw);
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
    final shipments = _summary?.shipments ?? const <CustomerShipmentItem>[];

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F172A),
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Lô hàng của tôi', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            Text(
              me?.fullName ?? 'Khách hàng',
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
        label: const Text('Hỏi trợ lý'),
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
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        decoration: BoxDecoration(
                          color: const Color(0xFFE0F2FE),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.verified_user, size: 16, color: Color(0xFF0369A1)),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                '${me?.scopeLabel ?? 'Phạm vi cá nhân • Khách hàng'} — Chỉ hiển thị các lô hàng thuộc tài khoản của bạn.',
                                style: const TextStyle(fontSize: 12, color: Color(0xFF0369A1), fontWeight: FontWeight.w500),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      if (shipments.isEmpty)
                        const Card(
                          elevation: 0,
                          child: Padding(
                            padding: EdgeInsets.all(24),
                            child: Text(
                              'Tài khoản của bạn chưa có lô hàng nào.',
                              textAlign: TextAlign.center,
                            ),
                          ),
                        )
                      else
                        ...shipments.map(_buildShipmentCard),
                      const SizedBox(height: 72),
                    ],
                  ),
                ),
    );
  }

  Widget _buildShipmentCard(CustomerShipmentItem item) {
    final temp = item.currentTemperatureC;
    final thermal = temp != null ? trangThaiNhietDo(temp, item.tempMin, item.tempMax) : null;

    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 10),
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
                  item.shipmentCode,
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                ),
                const Spacer(),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF1F5F9),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    item.statusLabel,
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(item.productType, style: const TextStyle(fontSize: 14, color: Color(0xFF334155))),
            const SizedBox(height: 6),
            Text(
              'Dải nhiệt yêu cầu: ${formatRangeVi(item.tempMin, item.tempMax)}',
              style: const TextStyle(fontSize: 13, color: Color(0xFF64748B)),
            ),
            if (temp != null && thermal != null) ...[
              const SizedBox(height: 10),
              Row(
                children: [
                  Text(
                    'Nhiệt độ hiện tại: ${formatTempVi(temp)}',
                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                  ),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: thermal.backgroundColor,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      thermal.labelVi,
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: thermal.color),
                    ),
                  ),
                ],
              ),
            ],
            if (item.openAlertsCount > 0) ...[
              const SizedBox(height: 8),
              Text(
                'Cảnh báo đang mở: ${item.openAlertsCount}',
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFFDC2626)),
              ),
            ],
            if (item.rejectedReason != null && item.rejectedReason!.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                'Lý do từ chối: ${item.rejectedReason}',
                style: const TextStyle(fontSize: 12, color: Color(0xFFB91C1C)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
