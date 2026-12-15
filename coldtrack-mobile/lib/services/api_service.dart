import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import '../models/coldtrack_models.dart';

class ApiException implements Exception {
  ApiException(this.message, {this.code, this.statusCode});
  final String message;
  final String? code;
  final int? statusCode;

  @override
  String toString() => message;
}

class ApiService {
  ApiService({
    required this.baseUrl,
    required this.accessToken,
    http.Client? client,
  }) : _client = client ?? http.Client();

  final String baseUrl;
  final String accessToken;
  final http.Client _client;
  static const _uuid = Uuid();

  Map<String, String> _headers({bool idempotent = false}) {
    return {
      'Authorization': 'Bearer $accessToken',
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true',
      if (idempotent) 'Idempotency-Key': _uuid.v4(),
    };
  }

  Future<dynamic> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool idempotent = false,
  }) async {
    final uri = Uri.parse('$baseUrl$path');
    late http.Response res;
    try {
      final encoded = body != null ? jsonEncode(body) : null;
      switch (method) {
        case 'GET':
          res = await _client.get(uri, headers: _headers()).timeout(const Duration(seconds: 12));
          break;
        case 'POST':
          res = await _client
              .post(uri, headers: _headers(idempotent: idempotent), body: encoded)
              .timeout(const Duration(seconds: 12));
          break;
        case 'PATCH':
          res = await _client
              .patch(uri, headers: _headers(idempotent: idempotent), body: encoded)
              .timeout(const Duration(seconds: 12));
          break;
        default:
          throw ApiException('Phương thức không hỗ trợ: $method');
      }
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Không thể kết nối máy chủ ColdTrack. Vui lòng kiểm tra mạng hoặc cấu hình URL.');
    }

    dynamic decoded;
    try {
      decoded = res.body.isNotEmpty ? jsonDecode(res.body) : null;
    } catch (_) {
      decoded = null;
    }

    if (res.statusCode >= 200 && res.statusCode < 300) {
      return decoded;
    }

    final errorObj = decoded is Map<String, dynamic> ? decoded['error'] as Map<String, dynamic>? : null;
    final code = errorObj?['code']?.toString();
    throw ApiException(_mapErrorVi(code, res.statusCode), code: code, statusCode: res.statusCode);
  }

  String _mapErrorVi(String? code, int status) {
    switch (code) {
      case 'VERSION_CONFLICT':
        return 'Dữ liệu chuyến vừa được cập nhật bởi người khác. Vui lòng làm mới và thử lại.';
      case 'VALIDATION_FAILED':
        return 'Thông số không hợp lệ. Kiểm tra lại dải [-25,0°C; +25,0°C], bước 0,5°C và khoảng cách ≥ 2,0°C.';
      case 'UNPROCESSABLE':
        return 'Trạng thái hiện tại không cho phép thực hiện thao tác này.';
      case 'FORBIDDEN':
        return 'Bạn không có quyền thực hiện thao tác này.';
      case 'UNAUTHENTICATED':
        return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
      case 'NOT_FOUND':
        return 'Không tìm thấy dữ liệu hoặc bạn không có quyền truy cập.';
      default:
        return 'Lỗi hệ thống ($status). Vui lòng thử lại.';
    }
  }

  Future<Map<String, dynamic>> fetchMySummaryRaw() async {
    final data = await _request('GET', '/api/v1/assistant/my-summary');
    return data as Map<String, dynamic>;
  }

  Future<VoiceQueryResponse> sendVoiceQuery(
    String text, {
    String? tripId,
    String? shipmentId,
    String? contextDeviceCode,
    String? contextCargo,
  }) async {
    final data = await _request(
      'POST',
      '/api/v1/assistant/voice-query',
      body: {
        'text': text,
        'context_device_code': ?contextDeviceCode,
        'context_cargo': ?contextCargo,
        'trip_id': ?tripId,
        'shipment_id': ?shipmentId,
      },
    );
    return VoiceQueryResponse.fromJson(data as Map<String, dynamic>);
  }

  Future<List<TemperatureConfigVersion>> listTemperatureConfigs(String tripId) async {
    final data = await _request('GET', '/api/v1/trips/$tripId/temperature-configs') as List<dynamic>;
    return data.map((e) => TemperatureConfigVersion.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<({TemperatureConfigVersion config, String commandId})> createTemperatureConfig({
    required String tripId,
    required double targetMin,
    required double targetMax,
    required int tripVersion,
  }) async {
    final data = await _request(
      'POST',
      '/api/v1/trips/$tripId/temperature-configs',
      idempotent: true,
      body: {
        'target_min': targetMin,
        'target_max': targetMax,
        'version': tripVersion,
      },
    ) as Map<String, dynamic>;

    return (
      config: TemperatureConfigVersion.fromJson(data),
      commandId: data['command_id']?.toString() ?? '',
    );
  }

  Future<DeviceCommandStatus> getDeviceCommand(String commandId) async {
    final data = await _request('GET', '/api/v1/device-commands/$commandId');
    return DeviceCommandStatus.fromJson(data as Map<String, dynamic>);
  }

  Future<DeviceLatestState> getDeviceLatestState(String deviceId) async {
    final data = await _request('GET', '/api/v1/devices/$deviceId/latest-state');
    return DeviceLatestState.fromJson(data as Map<String, dynamic>);
  }

  Future<void> updateTripNotes({
    required String tripId,
    required String notes,
    required int tripVersion,
  }) async {
    await _request(
      'PATCH',
      '/api/v1/trips/$tripId/notes',
      idempotent: true,
      body: {'driver_notes': notes, 'version': tripVersion},
    );
  }

  Future<void> acknowledgeAlert({
    required String alertId,
    required int alertVersion,
  }) async {
    await _request(
      'POST',
      '/api/v1/alerts/$alertId/acknowledge',
      idempotent: true,
      body: {'version': alertVersion},
    );
  }

  Future<void> departTrip({
    required String tripId,
    required int tripVersion,
  }) async {
    await _request(
      'POST',
      '/api/v1/trips/$tripId/depart',
      idempotent: true,
      body: {'version': tripVersion},
    );
  }
}
