import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../core/app_config.dart';
import '../models/coldtrack_models.dart';

class AuthException implements Exception {
  AuthException(this.message, {this.invalidateSession = false});
  final String message;
  final bool invalidateSession;

  @override
  String toString() => message;
}

class AuthService {
  static const _kAccessToken = 'coldtrack_access_token';
  static const _kRefreshToken = 'coldtrack_refresh_token';
  static const _kUserId = 'coldtrack_user_id';

  Future<AuthSession?> restoreSession(ServerConfig config) async {
    final prefs = await SharedPreferences.getInstance();
    final accessToken = prefs.getString(_kAccessToken);
    final refreshToken = prefs.getString(_kRefreshToken);
    final userId = prefs.getString(_kUserId);
    if (accessToken == null || accessToken.isEmpty || refreshToken == null || userId == null) {
      return null;
    }

    try {
      final profile = await _loadMe(config.apiBaseUrl, accessToken);
      return AuthSession(
        accessToken: accessToken,
        refreshToken: refreshToken,
        userId: userId,
        profile: profile,
      );
    } on AuthException catch (e) {
      if (e.invalidateSession) {
        await signOut();
        return null;
      }
      if (config.supabasePublishableKey.isNotEmpty) {
        try {
          return await refreshSession(config, refreshToken);
        } catch (_) {
          await signOut();
          return null;
        }
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  Future<AuthSession> signIn(ServerConfig config, String email, String password) async {
    if (config.supabasePublishableKey.isEmpty) {
      throw AuthException('Chưa cấu hình Supabase Publishable Key trong phần Cài đặt máy chủ.');
    }
    final uri = Uri.parse('${config.supabaseUrl}/auth/v1/token?grant_type=password');
    http.Response res;
    try {
      res = await http
          .post(
            uri,
            headers: {
              'Content-Type': 'application/json',
              'apikey': config.supabasePublishableKey,
              'ngrok-skip-browser-warning': 'true',
            },
            body: jsonEncode({'email': email.trim(), 'password': password}),
          )
          .timeout(const Duration(seconds: 12));
    } catch (_) {
      throw AuthException('Không thể kết nối máy chủ xác thực (${config.supabaseUrl}).');
    }

    final body = _tryDecode(res.body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final msg = body?['error_description']?.toString() ?? body?['msg']?.toString() ?? '';
      if (msg.toLowerCase().contains('invalid login')) {
        throw AuthException('Email hoặc mật khẩu không chính xác.');
      }
      throw AuthException(msg.isNotEmpty ? msg : 'Đăng nhập thất bại (${res.statusCode}).');
    }

    final accessToken = body?['access_token']?.toString() ?? '';
    final refreshToken = body?['refresh_token']?.toString() ?? '';
    final userObj = body?['user'] as Map<String, dynamic>?;
    final userId = userObj?['id']?.toString() ?? '';
    if (accessToken.isEmpty || userId.isEmpty) {
      throw AuthException('Phản hồi đăng nhập không hợp lệ.');
    }

    final profile = await _loadMe(config.apiBaseUrl, accessToken);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kAccessToken, accessToken);
    await prefs.setString(_kRefreshToken, refreshToken);
    await prefs.setString(_kUserId, userId);

    return AuthSession(
      accessToken: accessToken,
      refreshToken: refreshToken,
      userId: userId,
      profile: profile,
    );
  }

  Future<AuthSession> refreshSession(ServerConfig config, String refreshToken) async {
    final uri = Uri.parse('${config.supabaseUrl}/auth/v1/token?grant_type=refresh_token');
    final res = await http
        .post(
          uri,
          headers: {
            'Content-Type': 'application/json',
            'apikey': config.supabasePublishableKey,
            'ngrok-skip-browser-warning': 'true',
          },
          body: jsonEncode({'refresh_token': refreshToken}),
        )
        .timeout(const Duration(seconds: 12));
    final body = _tryDecode(res.body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw AuthException('Phiên đăng nhập đã hết hạn.', invalidateSession: true);
    }
    final accessToken = body?['access_token']?.toString() ?? '';
    final nextRefresh = body?['refresh_token']?.toString() ?? refreshToken;
    final userId = (body?['user'] as Map<String, dynamic>?)?['id']?.toString() ?? '';
    final profile = await _loadMe(config.apiBaseUrl, accessToken);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kAccessToken, accessToken);
    await prefs.setString(_kRefreshToken, nextRefresh);
    if (userId.isNotEmpty) {
      await prefs.setString(_kUserId, userId);
    }
    return AuthSession(
      accessToken: accessToken,
      refreshToken: nextRefresh,
      userId: userId.isNotEmpty ? userId : profile.id,
      profile: profile,
    );
  }

  Future<void> signOut() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kAccessToken);
    await prefs.remove(_kRefreshToken);
    await prefs.remove(_kUserId);
  }

  Future<MeProfile> _loadMe(String apiBaseUrl, String accessToken) async {
    http.Response res;
    try {
      res = await http
          .get(
            Uri.parse('$apiBaseUrl/api/v1/me'),
            headers: {
              'Authorization': 'Bearer $accessToken',
              'ngrok-skip-browser-warning': 'true',
            },
          )
          .timeout(const Duration(seconds: 10));
    } catch (_) {
      throw AuthException('Không thể kết nối API ColdTrack ($apiBaseUrl).');
    }

    final body = _tryDecode(res.body);
    if (res.statusCode == 403) {
      final code = (body?['error'] as Map<String, dynamic>?)?['code']?.toString();
      if (code == 'ACCOUNT_PENDING') {
        throw AuthException('Tài khoản đang chờ quản trị viên duyệt.', invalidateSession: true);
      }
      throw AuthException('Tài khoản chưa kích hoạt hoặc đã bị tạm ngưng.', invalidateSession: true);
    }
    if (res.statusCode == 401) {
      throw AuthException('Phiên đăng nhập không hợp lệ.', invalidateSession: true);
    }
    if (res.statusCode < 200 || res.statusCode >= 300 || body == null) {
      throw AuthException('Không thể tải hồ sơ người dùng (${res.statusCode}).');
    }

    return MeProfile.fromJson(body);
  }

  Map<String, dynamic>? _tryDecode(String raw) {
    try {
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }
}
