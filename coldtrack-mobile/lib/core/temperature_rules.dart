import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

enum ThermalStatus { inRange, nearLimit, outOfRange, critical }

const temperaturePresets = [
  (name: 'Đông lạnh', min: -22.0, max: -18.0),
  (name: 'Bảo quản mát', min: 2.0, max: 8.0),
  (name: 'Test nhiệt độ phòng', min: 22.0, max: 26.0),
];

extension ThermalStatusX on ThermalStatus {
  String get labelVi {
    switch (this) {
      case ThermalStatus.inRange:
        return 'Trong ngưỡng';
      case ThermalStatus.nearLimit:
        return 'Tiến sát ngưỡng';
      case ThermalStatus.outOfRange:
        return 'Vượt ngưỡng';
      case ThermalStatus.critical:
        return 'Nghiêm trọng';
    }
  }

  Color get color {
    switch (this) {
      case ThermalStatus.inRange:
        return const Color(0xFF16A34A);
      case ThermalStatus.nearLimit:
        return const Color(0xFFD97706);
      case ThermalStatus.outOfRange:
        return const Color(0xFFEA580C);
      case ThermalStatus.critical:
        return const Color(0xFFDC2626);
    }
  }

  Color get backgroundColor {
    switch (this) {
      case ThermalStatus.inRange:
        return const Color(0xFFDCFCE7);
      case ThermalStatus.nearLimit:
        return const Color(0xFFFEF3C7);
      case ThermalStatus.outOfRange:
        return const Color(0xFFFFEDD5);
      case ThermalStatus.critical:
        return const Color(0xFFFEE2E2);
    }
  }
}

ThermalStatus trangThaiNhietDo(double temp, double min, double max) {
  if (temp >= min && temp <= max) {
    final nearMargin = (temp - min) < (max - temp) ? (temp - min) : (max - temp);
    return nearMargin >= 1.0 ? ThermalStatus.inRange : ThermalStatus.nearLimit;
  }
  final exceed = temp < min ? (min - temp) : (temp - max);
  return exceed < 2.0 ? ThermalStatus.outOfRange : ThermalStatus.critical;
}

String? validateThresholdRange(double min, double max) {
  if (!min.isFinite || !max.isFinite) {
    return 'Vui lòng nhập đầy đủ ngưỡng nhiệt độ.';
  }
  if (min < -25.0 || max > 26.0) {
    return 'Dải nhiệt độ phải nằm trong khoảng từ -25°C đến 26°C.';
  }
  if ((min * 2).roundToDouble() != min * 2 || (max * 2).roundToDouble() != max * 2) {
    return 'Ngưỡng nhiệt độ phải là bội số của 0,5°C.';
  }
  if (max - min < 2.0) {
    return 'Khoảng cách giữa ngưỡng tối đa và tối thiểu phải từ 2,0°C trở lên.';
  }
  return null;
}

String formatTempVi(double? value) {
  if (value == null) return 'Chưa có dữ liệu';
  return '${value.toStringAsFixed(1).replaceAll('.', ',')} °C';
}

String formatRangeVi(double min, double max) {
  return '${formatTempVi(min)} đến ${formatTempVi(max)}';
}

String formatDateTimeVi(DateTime? dt) {
  if (dt == null) return 'Chưa có dữ liệu';
  final local = dt.toLocal();
  return DateFormat('dd/MM/yyyy HH:mm:ss').format(local);
}

String formatTimeShortVi(DateTime? dt) {
  if (dt == null) return '--:--';
  return DateFormat('HH:mm').format(dt.toLocal());
}

String configStatusVi(String? status) {
  switch (status) {
    case 'applied':
      return 'Đã áp dụng';
    case 'sent':
      return 'Đã gửi thiết bị';
    case 'approved':
      return 'Đã duyệt';
    case 'failed':
      return 'Thất bại';
    case 'superseded':
      return 'Đã thay thế';
    default:
      return 'Chưa cấu hình';
  }
}

String commandStatusVi(String? status) {
  switch (status) {
    case 'queued':
      return 'Đang xếp hàng gửi';
    case 'sent':
      return 'Đã gửi xuống thiết bị';
    case 'acked_applied':
      return 'Thiết bị đã xác nhận áp dụng';
    case 'acked_rejected':
      return 'Thiết bị từ chối lệnh';
    case 'timed_out':
      return 'Quá thời hạn xác nhận (30s)';
    case 'failed':
      return 'Gửi lệnh thất bại';
    default:
      return status ?? 'Đang xử lý';
  }
}

String commandFailureReasonVi(String? reason) {
  switch (reason) {
    case 'superseded_command':
      return 'Đã bị thay thế bởi phiên bản mới hơn';
    case 'confirmation_timeout':
      return 'Hết thời hạn 30 giây chờ thiết bị phản hồi';
    case 'publish_failed':
      return 'Không thể phát lệnh xuống thiết bị';
    case 'device_failed':
      return 'Thiết bị báo lỗi khi áp dụng';
    case 'expired':
      return 'Lệnh đã hết hạn';
    default:
      return reason ?? '';
  }
}

String tripStatusVi(String status) {
  switch (status) {
    case 'scheduled':
      return 'Chờ xuất phát';
    case 'in_transit':
      return 'Đang vận chuyển';
    case 'completed':
      return 'Hoàn thành';
    case 'cancelled':
      return 'Đã hủy';
    default:
      return status;
  }
}
