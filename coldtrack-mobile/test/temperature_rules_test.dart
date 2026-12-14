import 'package:flutter_test/flutter_test.dart';
import 'package:coldtrack_mobile/core/temperature_rules.dart';

void main() {
  group('trangThaiNhietDo boundaries', () {
    test('matches RULES.md thresholds', () {
      expect(trangThaiNhietDo(-19.0, -20.0, -18.0), ThermalStatus.inRange);
      expect(trangThaiNhietDo(-20.0, -20.0, -18.0), ThermalStatus.nearLimit);
      expect(trangThaiNhietDo(-18.0, -20.0, -18.0), ThermalStatus.nearLimit);
      expect(trangThaiNhietDo(-17.0, -20.0, -18.0), ThermalStatus.outOfRange);
      expect(trangThaiNhietDo(-16.0, -20.0, -18.0), ThermalStatus.critical);
      expect(trangThaiNhietDo(-22.0, -20.0, -18.0), ThermalStatus.critical);
    });
  });

  group('validateThresholdRange', () {
    test('enforces [-25, -15], 0.5 step, and >= 2.0 width', () {
      expect(validateThresholdRange(-20.0, -18.0), isNull);
      expect(validateThresholdRange(-25.0, -15.0), isNull);
      expect(validateThresholdRange(-25.5, -18.0), isNotNull);
      expect(validateThresholdRange(-20.0, -14.5), isNotNull);
      expect(validateThresholdRange(-19.0, -18.0), isNotNull);
      expect(validateThresholdRange(-20.3, -18.0), isNotNull);
    });
  });
}
