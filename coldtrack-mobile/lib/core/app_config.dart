import 'package:shared_preferences/shared_preferences.dart';

const bool kDemoMode = bool.fromEnvironment('DEMO_MODE', defaultValue: false);

class ServerConfig {
  ServerConfig({
    required this.apiBaseUrl,
    required this.supabaseUrl,
    required this.supabasePublishableKey,
  });

  final String apiBaseUrl;
  final String supabaseUrl;
  final String supabasePublishableKey;

  static const _kApiUrlKey = 'coldtrack_api_url';
  static const _kSupabaseUrlKey = 'coldtrack_supabase_url';
  static const _kSupabaseKeyKey = 'coldtrack_supabase_key';

  static const String _defaultApiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'https://enchilada-sleek-undefined.ngrok-free.dev',
  );
  static const String _defaultSupabaseUrl = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://enchilada-sleek-undefined.ngrok-free.dev',
  );
  static const String _defaultSupabaseKey = String.fromEnvironment(
    'SUPABASE_PUBLISHABLE_KEY',
    defaultValue: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
  );

  static ServerConfig defaults() {
    return ServerConfig(
      apiBaseUrl: _normalizeUrl(_defaultApiUrl),
      supabaseUrl: _normalizeUrl(_defaultSupabaseUrl),
      supabasePublishableKey: _defaultSupabaseKey.trim(),
    );
  }

  static Future<ServerConfig> load() async {
    final prefs = await SharedPreferences.getInstance();
    final savedSbKey = (prefs.getString(_kSupabaseKeyKey) ?? '').trim();
    if (savedSbKey.isEmpty) {
      return defaults();
    }
    return ServerConfig(
      apiBaseUrl: _normalizeUrl(prefs.getString(_kApiUrlKey) ?? _defaultApiUrl),
      supabaseUrl: _normalizeUrl(prefs.getString(_kSupabaseUrlKey) ?? _defaultSupabaseUrl),
      supabasePublishableKey: savedSbKey,
    );
  }

  Future<void> save() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kApiUrlKey, _normalizeUrl(apiBaseUrl));
    await prefs.setString(_kSupabaseUrlKey, _normalizeUrl(supabaseUrl));
    await prefs.setString(_kSupabaseKeyKey, supabasePublishableKey.trim());
  }

  static String _normalizeUrl(String raw) {
    final trimmed = raw.trim();
    return trimmed.endsWith('/') ? trimmed.substring(0, trimmed.length - 1) : trimmed;
  }
}
