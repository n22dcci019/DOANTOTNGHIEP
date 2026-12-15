double? _toDouble(dynamic v) {
  if (v == null) return null;
  if (v is num) return v.toDouble();
  return double.tryParse(v.toString());
}

DateTime? _toDate(dynamic v) {
  if (v == null) return null;
  return DateTime.tryParse(v.toString());
}

class MeProfile {
  MeProfile({
    required this.id,
    required this.fullName,
    required this.email,
    required this.roleCode,
    required this.scopeLabel,
    this.phone,
  });

  final String id;
  final String fullName;
  final String email;
  final String roleCode;
  final String scopeLabel;
  final String? phone;

  factory MeProfile.fromJson(Map<String, dynamic> json) {
    return MeProfile(
      id: json['id']?.toString() ?? '',
      fullName: json['full_name']?.toString() ?? 'Người dùng ColdTrack',
      email: json['email']?.toString() ?? '',
      roleCode: json['role_code']?.toString() ?? '',
      scopeLabel: json['scope_label']?.toString() ?? '',
      phone: json['phone']?.toString(),
    );
  }
}

class AuthSession {
  AuthSession({
    required this.accessToken,
    required this.refreshToken,
    required this.userId,
    required this.profile,
  });

  final String accessToken;
  final String refreshToken;
  final String userId;
  final MeProfile profile;
}

class AlertItem {
  AlertItem({
    required this.id,
    required this.type,
    required this.title,
    required this.status,
    required this.openedAt,
    required this.version,
    this.acknowledgedAt,
  });

  final String id;
  final String type;
  final String title;
  final String status;
  final DateTime? openedAt;
  final DateTime? acknowledgedAt;
  final int version;

  factory AlertItem.fromJson(Map<String, dynamic> json) {
    return AlertItem(
      id: json['id']?.toString() ?? '',
      type: json['type']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Cảnh báo hệ thống',
      status: json['status']?.toString() ?? 'open',
      openedAt: _toDate(json['opened_at']),
      acknowledgedAt: _toDate(json['acknowledged_at']),
      version: (json['version'] as num?)?.toInt() ?? 1,
    );
  }
}

class DriverTripDetail {
  DriverTripDetail({
    required this.tripId,
    required this.tripCode,
    required this.shipmentId,
    required this.status,
    required this.statusLabel,
    required this.version,
    required this.productType,
    required this.deviceId,
    required this.deviceCode,
    required this.targetMin,
    required this.targetMax,
    required this.connectionState,
    required this.alerts,
    this.vehiclePlate,
    this.driverNotes,
    this.warehouseNotes,
    this.configVersionNo,
    this.configStatus,
    this.deviceConfigVersionNo,
    this.temperatureC,
    this.humidityPct,
    this.doorOpen,
    this.doorOpenCount = 0,
    this.doorCloseCount = 0,
    this.doorSensorStatus,
    this.doorDistanceCm,
    this.doorThresholdCm,
    this.gpsFix = false,
    this.lat,
    this.lng,
    this.relayState,
    this.controlMode,
    this.lastReceivedAt,
  });

  final String tripId;
  final String tripCode;
  final String shipmentId;
  final String status;
  final String statusLabel;
  final int version;
  final String productType;
  final String? vehiclePlate;
  final String? driverNotes;
  final String? warehouseNotes;
  final String deviceId;
  final String deviceCode;
  final double targetMin;
  final double targetMax;
  final int? configVersionNo;
  final String? configStatus;
  final int? deviceConfigVersionNo;
  final double? temperatureC;
  final double? humidityPct;
  final bool? doorOpen;
  final int doorOpenCount;
  final int doorCloseCount;
  final String? doorSensorStatus;
  final double? doorDistanceCm;
  final double? doorThresholdCm;
  final bool gpsFix;
  final double? lat;
  final double? lng;
  final String connectionState;
  final String? relayState;
  final String? controlMode;
  final DateTime? lastReceivedAt;
  final List<AlertItem> alerts;

  factory DriverTripDetail.fromJson(Map<String, dynamic> json) {
    final rawAlerts = (json['alerts'] as List<dynamic>?) ?? const [];
    return DriverTripDetail(
      tripId: json['trip_id']?.toString() ?? '',
      tripCode: json['trip_code']?.toString() ?? '',
      shipmentId: json['shipment_id']?.toString() ?? '',
      status: json['status']?.toString() ?? '',
      statusLabel: json['status_label']?.toString() ?? '',
      version: (json['version'] as num?)?.toInt() ?? 1,
      productType: json['product_type']?.toString() ?? 'Thực phẩm đông lạnh',
      vehiclePlate: json['vehicle_plate']?.toString(),
      driverNotes: json['driver_notes']?.toString(),
      warehouseNotes: json['warehouse_notes']?.toString(),
      deviceId: json['device_id']?.toString() ?? '',
      deviceCode: json['device_code']?.toString() ?? '',
      targetMin: _toDouble(json['target_min']) ?? -20.0,
      targetMax: _toDouble(json['target_max']) ?? -18.0,
      configVersionNo: (json['config_version_no'] as num?)?.toInt(),
      configStatus: json['config_status']?.toString(),
      deviceConfigVersionNo: (json['device_config_version_no'] as num?)?.toInt(),
      temperatureC: _toDouble(json['temperature_c']),
      humidityPct: _toDouble(json['humidity_pct']),
      doorOpen: json['door_open'] as bool?,
      doorOpenCount: (json['door_open_count'] as num?)?.toInt() ?? 0,
      doorCloseCount: (json['door_close_count'] as num?)?.toInt() ?? 0,
      doorSensorStatus: json['door_sensor_status']?.toString(),
      doorDistanceCm: _toDouble(json['door_distance_cm']),
      doorThresholdCm: _toDouble(json['door_threshold_cm']),
      gpsFix: (json['gps_fix'] as bool?) ?? false,
      lat: _toDouble(json['lat']),
      lng: _toDouble(json['lng']),
      connectionState: json['connection_state']?.toString() ?? 'offline',
      relayState: json['relay_state']?.toString(),
      controlMode: json['control_mode']?.toString(),
      lastReceivedAt: _toDate(json['last_received_at']),
      alerts: rawAlerts.map((e) => AlertItem.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }
}

class DriverSummary {
  DriverSummary({
    required this.me,
    required this.dispatchHotline,
    required this.suggestions,
    this.activeTrip,
  });

  final MeProfile me;
  final String dispatchHotline;
  final List<String> suggestions;
  final DriverTripDetail? activeTrip;

  factory DriverSummary.fromJson(Map<String, dynamic> json) {
    return DriverSummary(
      me: MeProfile.fromJson(json['me'] as Map<String, dynamic>),
      dispatchHotline: json['dispatch_hotline']?.toString() ?? '1900 6868',
      suggestions: ((json['suggestions'] as List<dynamic>?) ?? const []).map((e) => e.toString()).toList(),
      activeTrip: json['active_trip'] != null
          ? DriverTripDetail.fromJson(json['active_trip'] as Map<String, dynamic>)
          : null,
    );
  }
}

class CustomerShipmentItem {
  CustomerShipmentItem({
    required this.shipmentId,
    required this.shipmentCode,
    required this.productType,
    required this.status,
    required this.statusLabel,
    required this.tempMin,
    required this.tempMax,
    required this.openAlertsCount,
    this.currentTemperatureC,
    this.thermalStatus,
    this.lastUpdatedAt,
    this.warehouseNotes,
    this.rejectedReason,
  });

  final String shipmentId;
  final String shipmentCode;
  final String productType;
  final String status;
  final String statusLabel;
  final double tempMin;
  final double tempMax;
  final double? currentTemperatureC;
  final String? thermalStatus;
  final DateTime? lastUpdatedAt;
  final int openAlertsCount;
  final String? warehouseNotes;
  final String? rejectedReason;

  factory CustomerShipmentItem.fromJson(Map<String, dynamic> json) {
    return CustomerShipmentItem(
      shipmentId: json['shipment_id']?.toString() ?? '',
      shipmentCode: json['shipment_code']?.toString() ?? '',
      productType: json['product_type']?.toString() ?? 'Thực phẩm đông lạnh',
      status: json['status']?.toString() ?? '',
      statusLabel: json['status_label']?.toString() ?? '',
      tempMin: _toDouble(json['temp_min']) ?? -20.0,
      tempMax: _toDouble(json['temp_max']) ?? -18.0,
      currentTemperatureC: _toDouble(json['current_temperature_c']),
      thermalStatus: json['thermal_status']?.toString(),
      lastUpdatedAt: _toDate(json['last_updated_at']),
      openAlertsCount: (json['open_alerts_count'] as num?)?.toInt() ?? 0,
      warehouseNotes: json['warehouse_notes']?.toString(),
      rejectedReason: json['rejected_reason']?.toString(),
    );
  }
}

class CustomerSummary {
  CustomerSummary({
    required this.me,
    required this.suggestions,
    required this.shipments,
  });

  final MeProfile me;
  final List<String> suggestions;
  final List<CustomerShipmentItem> shipments;

  factory CustomerSummary.fromJson(Map<String, dynamic> json) {
    final rawList = (json['shipments'] as List<dynamic>?) ?? const [];
    return CustomerSummary(
      me: MeProfile.fromJson(json['me'] as Map<String, dynamic>),
      suggestions: ((json['suggestions'] as List<dynamic>?) ?? const []).map((e) => e.toString()).toList(),
      shipments: rawList.map((e) => CustomerShipmentItem.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }
}

class ManagedTripItem {
  ManagedTripItem({
    required this.tripId,
    required this.tripCode,
    required this.shipmentId,
    required this.status,
    required this.statusLabel,
    required this.version,
    required this.productType,
    required this.driverName,
    required this.deviceId,
    required this.deviceCode,
    required this.connectionState,
    required this.targetMin,
    required this.targetMax,
    this.temperatureC,
    this.serverConfigVersionNo,
    this.serverConfigStatus,
    this.deviceConfigVersionNo,
    this.lastReceivedAt,
  });

  final String tripId;
  final String tripCode;
  final String shipmentId;
  final String status;
  final String statusLabel;
  final int version;
  final String productType;
  final String driverName;
  final String deviceId;
  final String deviceCode;
  final String connectionState;
  final double? temperatureC;
  final double targetMin;
  final double targetMax;
  final int? serverConfigVersionNo;
  final String? serverConfigStatus;
  final int? deviceConfigVersionNo;
  final DateTime? lastReceivedAt;

  factory ManagedTripItem.fromJson(Map<String, dynamic> json) {
    return ManagedTripItem(
      tripId: json['trip_id']?.toString() ?? '',
      tripCode: json['trip_code']?.toString() ?? '',
      shipmentId: json['shipment_id']?.toString() ?? '',
      status: json['status']?.toString() ?? '',
      statusLabel: json['status_label']?.toString() ?? '',
      version: (json['version'] as num?)?.toInt() ?? 1,
      productType: json['product_type']?.toString() ?? 'Thực phẩm đông lạnh',
      driverName: json['driver_name']?.toString() ?? 'Tài xế',
      deviceId: json['device_id']?.toString() ?? '',
      deviceCode: json['device_code']?.toString() ?? '',
      connectionState: json['connection_state']?.toString() ?? 'offline',
      temperatureC: _toDouble(json['temperature_c']),
      targetMin: _toDouble(json['target_min']) ?? -20.0,
      targetMax: _toDouble(json['target_max']) ?? -18.0,
      serverConfigVersionNo: (json['server_config_version_no'] as num?)?.toInt(),
      serverConfigStatus: json['server_config_status']?.toString(),
      deviceConfigVersionNo: (json['device_config_version_no'] as num?)?.toInt(),
      lastReceivedAt: _toDate(json['last_received_at']),
    );
  }
}

class ManagerSummary {
  ManagerSummary({
    required this.me,
    required this.suggestions,
    required this.openAlertsCount,
    required this.trips,
  });

  final MeProfile me;
  final List<String> suggestions;
  final int openAlertsCount;
  final List<ManagedTripItem> trips;

  factory ManagerSummary.fromJson(Map<String, dynamic> json) {
    final rawTrips = (json['trips'] as List<dynamic>?) ?? const [];
    return ManagerSummary(
      me: MeProfile.fromJson(json['me'] as Map<String, dynamic>),
      suggestions: ((json['suggestions'] as List<dynamic>?) ?? const []).map((e) => e.toString()).toList(),
      openAlertsCount: (json['open_alerts_count'] as num?)?.toInt() ?? 0,
      trips: rawTrips.map((e) => ManagedTripItem.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }
}

class TemperatureConfigVersion {
  TemperatureConfigVersion({
    required this.id,
    required this.configVersionNo,
    required this.targetMin,
    required this.targetMax,
    required this.status,
    required this.issuedAt,
    this.appliedAt,
    this.failureReason,
  });

  final String id;
  final int configVersionNo;
  final double targetMin;
  final double targetMax;
  final String status;
  final DateTime? issuedAt;
  final DateTime? appliedAt;
  final String? failureReason;

  factory TemperatureConfigVersion.fromJson(Map<String, dynamic> json) {
    return TemperatureConfigVersion(
      id: json['id']?.toString() ?? '',
      configVersionNo: (json['config_version_no'] as num?)?.toInt() ?? 1,
      targetMin: _toDouble(json['target_min']) ?? -20.0,
      targetMax: _toDouble(json['target_max']) ?? -18.0,
      status: json['status']?.toString() ?? 'approved',
      issuedAt: _toDate(json['issued_at']),
      appliedAt: _toDate(json['applied_at']),
      failureReason: json['failure_reason']?.toString(),
    );
  }
}

class DeviceCommandAck {
  DeviceCommandAck({
    required this.ackId,
    required this.result,
    this.reason,
    this.receivedAt,
  });

  final String ackId;
  final String result;
  final String? reason;
  final DateTime? receivedAt;

  factory DeviceCommandAck.fromJson(Map<String, dynamic> json) {
    return DeviceCommandAck(
      ackId: json['ack_id']?.toString() ?? '',
      result: json['result']?.toString() ?? '',
      reason: json['reason']?.toString(),
      receivedAt: _toDate(json['received_at']),
    );
  }
}

class DeviceCommandStatus {
  DeviceCommandStatus({
    required this.commandId,
    required this.status,
    required this.acks,
    this.failureReason,
    this.issuedAt,
    this.expiresAt,
  });

  final String commandId;
  final String status;
  final String? failureReason;
  final DateTime? issuedAt;
  final DateTime? expiresAt;
  final List<DeviceCommandAck> acks;

  factory DeviceCommandStatus.fromJson(Map<String, dynamic> json) {
    final rawAcks = (json['acks'] as List<dynamic>?) ?? const [];
    return DeviceCommandStatus(
      commandId: json['command_id']?.toString() ?? '',
      status: json['status']?.toString() ?? 'queued',
      failureReason: json['failure_reason']?.toString(),
      issuedAt: _toDate(json['issued_at']),
      expiresAt: _toDate(json['expires_at']),
      acks: rawAcks.map((e) => DeviceCommandAck.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }
}

class DeviceLatestState {
  DeviceLatestState({
    required this.deviceId,
    this.temperatureC,
    this.connectionState,
    this.configVersionNo,
    this.lastReceivedAt,
  });

  final String deviceId;
  final double? temperatureC;
  final String? connectionState;
  final int? configVersionNo;
  final DateTime? lastReceivedAt;

  factory DeviceLatestState.fromJson(Map<String, dynamic> json) {
    return DeviceLatestState(
      deviceId: json['device_id']?.toString() ?? '',
      temperatureC: _toDouble(json['temperature_c']),
      connectionState: json['connection_state']?.toString(),
      configVersionNo: (json['config_version_no'] as num?)?.toInt(),
      lastReceivedAt: _toDate(json['last_received_at']),
    );
  }
}

class PendingVoiceAction {
  PendingVoiceAction({
    required this.type,
    required this.label,
    required this.payload,
  });

  final String type;
  final String label;
  final Map<String, dynamic> payload;

  factory PendingVoiceAction.fromJson(Map<String, dynamic> json) {
    return PendingVoiceAction(
      type: json['type']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
      payload: (json['payload'] as Map<String, dynamic>?) ?? const {},
    );
  }
}

typedef TemperatureRecommendation = ({double min, double max});

class VoiceQueryResponse {
  VoiceQueryResponse({
    required this.allowed,
    required this.roleCode,
    required this.scopeLabel,
    required this.intent,
    required this.classifier,
    this.contextDeviceCode,
    this.contextCargo,
    this.temperatureRecommendation,
    required this.displayText,
    required this.spokenText,
    required this.suggestions,
    this.pendingAction,
  });

  final bool allowed;
  final String roleCode;
  final String scopeLabel;
  final String intent;
  final String classifier;
  final String? contextDeviceCode;
  final String? contextCargo;
  final TemperatureRecommendation? temperatureRecommendation;
  final String displayText;
  final String spokenText;
  final List<String> suggestions;
  final PendingVoiceAction? pendingAction;

  factory VoiceQueryResponse.fromJson(Map<String, dynamic> json) {
    final range = json['temperature_recommendation'];
    final min = range is Map ? _toDouble(range['min']) : null;
    final max = range is Map ? _toDouble(range['max']) : null;
    return VoiceQueryResponse(
      temperatureRecommendation: min != null && max != null ? (min: min, max: max) : null,
      allowed: (json['allowed'] as bool?) ?? false,
      roleCode: json['role_code']?.toString() ?? '',
      scopeLabel: json['scope_label']?.toString() ?? '',
      intent: json['intent']?.toString() ?? '',
      classifier: json['classifier']?.toString() ?? 'local',
      contextDeviceCode: json['context_device_code'] as String?,
      contextCargo: json['context_cargo'] as String?,
      displayText: json['display_text']?.toString() ?? '',
      spokenText: json['spoken_text']?.toString() ?? '',
      suggestions: ((json['suggestions'] as List<dynamic>?) ?? const []).map((e) => e.toString()).toList(),
      pendingAction: json['pending_action'] != null
          ? PendingVoiceAction.fromJson(json['pending_action'] as Map<String, dynamic>)
          : null,
    );
  }
}
