import 'package:flutter/material.dart';
import '../core/temperature_rules.dart';

class ThermalBar extends StatelessWidget {
  const ThermalBar({
    super.key,
    required this.targetMin,
    required this.targetMax,
    this.currentTemp,
  });

  final double targetMin;
  final double targetMax;
  final double? currentTemp;

  static const double _scaleMin = -25.0;
  double get _scaleMax {
    final current = currentTemp ?? targetMax;
    if (targetMax <= -15 && current >= -25 && current <= -15) return -15;
    return current > 26 ? current : 26.0;
  }

  double _fraction(double value) {
    return ((value - _scaleMin) / (_scaleMax - _scaleMin)).clamp(0.0, 1.0);
  }

  @override
  Widget build(BuildContext context) {
    final minFrac = _fraction(targetMin);
    final maxFrac = _fraction(targetMax);
    final curFrac = currentTemp != null ? _fraction(currentTemp!) : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: 26,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final width = constraints.maxWidth;
              return Stack(
                clipBehavior: Clip.none,
                alignment: Alignment.centerLeft,
                children: [
                  Container(
                    height: 10,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(999),
                      gradient: const LinearGradient(
                        colors: [
                          Color(0xFFDC2626),
                          Color(0xFFEA580C),
                          Color(0xFF16A34A),
                          Color(0xFFEA580C),
                          Color(0xFFDC2626),
                        ],
                      ),
                    ),
                  ),
                  Positioned(
                    left: minFrac * width,
                    width: ((maxFrac - minFrac) * width).clamp(8.0, width),
                    child: Container(
                      height: 14,
                      decoration: BoxDecoration(
                        color: const Color(0xFF16A34A).withValues(alpha: 0.9),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: Colors.white, width: 1.5),
                      ),
                    ),
                  ),
                  if (curFrac != null)
                    Positioned(
                      left: (curFrac * width - 8).clamp(0.0, width - 16),
                      child: Container(
                        width: 16,
                        height: 16,
                        decoration: BoxDecoration(
                          color: const Color(0xFF0F172A),
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
        const SizedBox(height: 4),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text('-25,0°C', style: TextStyle(fontSize: 11, color: Color(0xFF64748B))),
            Text(
              'Mục tiêu: ${formatRangeVi(targetMin, targetMax)}',
              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF0F172A)),
            ),
            Text(formatTempVi(_scaleMax), style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
          ],
        ),
      ],
    );
  }
}
