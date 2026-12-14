import 'package:flutter/material.dart';
import 'core/app_config.dart';
import 'screens/web_portal_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ColdTrackApp());
}

class ColdTrackApp extends StatefulWidget {
  const ColdTrackApp({super.key});

  @override
  State<ColdTrackApp> createState() => _ColdTrackAppState();
}

class _ColdTrackAppState extends State<ColdTrackApp> {
  ServerConfig? _config;
  bool _bootstrapping = true;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    final cfg = await ServerConfig.load();
    if (!mounted) return;
    setState(() {
      _config = cfg;
      _bootstrapping = false;
    });
  }

  Future<void> _openServerSettings(BuildContext context) async {
    final current = _config ?? ServerConfig.defaults();
    final apiCtrl = TextEditingController(text: current.apiBaseUrl);

    final updated = await showModalBottomSheet<ServerConfig>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Cài đặt máy chủ', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            const Text(
              'Mặc định dùng Ngrok để kết nối qua Wi-Fi/4G.',
              style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: apiCtrl,
              decoration: const InputDecoration(
                labelText: 'Server URL',
                hintText: 'https://enchilada-sleek-undefined.ngrok-free.dev',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                OutlinedButton(
                  onPressed: () {
                    final def = ServerConfig.defaults();
                    apiCtrl.text = def.apiBaseUrl;
                  },
                  child: const Text('Mặc định (Ngrok)'),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton(
                    onPressed: () {
                      Navigator.pop(
                        ctx,
                        ServerConfig(
                          apiBaseUrl: apiCtrl.text.trim(),
                          supabaseUrl: apiCtrl.text.trim(),
                          supabasePublishableKey: current.supabasePublishableKey,
                        ),
                      );
                    },
                    child: const Text('Lưu cấu hình'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );

    if (updated != null) {
      await updated.save();
      final normalized = await ServerConfig.load();
      if (!mounted) return;
      setState(() => _config = normalized);
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ColdTrack',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF0284C7),
          surface: const Color(0xFFF8FAFC),
        ),
      ),
      home: Builder(
        builder: (homeContext) {
          if (_bootstrapping || _config == null) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            );
          }

          return WebPortalScreen(
            initialUrl: '${_config!.apiBaseUrl}/login',
            onOpenServerSettings: () => _openServerSettings(homeContext),
          );
        },
      ),
    );
  }
}
