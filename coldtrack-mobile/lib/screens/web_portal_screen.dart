import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

class WebPortalScreen extends StatefulWidget {
  const WebPortalScreen({
    super.key,
    required this.initialUrl,
    required this.onOpenServerSettings,
  });

  final String initialUrl;
  final VoidCallback onOpenServerSettings;

  @override
  State<WebPortalScreen> createState() => _WebPortalScreenState();
}

class _WebPortalScreenState extends State<WebPortalScreen> {
  late final WebViewController _controller;
  int _progress = 0;
  bool _hasError = false;
  String? _errorText;
  bool _canGoBack = false;
  bool _showNetworkShortcut = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setUserAgent('ColdTrackAndroid/1.0 (Android; Mobile)')
      ..setBackgroundColor(const Color(0xFFF8FAFC))
      ..setNavigationDelegate(
        NavigationDelegate(
          onUrlChange: (change) {
            final uri = Uri.tryParse(change.url ?? '');
            final portal = Uri.parse(widget.initialUrl);
            final show = uri != null &&
                uri.scheme == portal.scheme &&
                uri.host == portal.host &&
                uri.port == portal.port &&
                (uri.path == '/admin' || uri.path.startsWith('/admin/'));
            if (mounted && show != _showNetworkShortcut) {
              setState(() => _showNetworkShortcut = show);
            }
          },
          onProgress: (progress) {
            if (!mounted) return;
            setState(() => _progress = progress);
          },
          onPageStarted: (_) {
            if (!mounted) return;
            setState(() {
              _hasError = false;
              _errorText = null;
            });
          },
          onPageFinished: (_) async {
            final canBack = await _controller.canGoBack();
            if (!mounted) return;
            setState(() {
              _progress = 100;
              _canGoBack = canBack;
            });
          },
          onWebResourceError: (error) {
            if (error.isForMainFrame != true) return;
            if (!mounted) return;
            setState(() {
              _hasError = true;
              _errorText = error.description;
            });
          },
        ),
      );

    final platform = _controller.platform;
    if (platform is AndroidWebViewController) {
      platform.setOnPlatformPermissionRequest((request) {
        request.grant();
      });
    }

    _loadHome();
  }

  @override
  void didUpdateWidget(covariant WebPortalScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialUrl != widget.initialUrl) {
      _loadHome();
    }
  }

  void _loadHome() {
    setState(() {
      _hasError = false;
      _errorText = null;
      _progress = 10;
    });
    _controller.loadRequest(
      Uri.parse(widget.initialUrl),
      headers: const {'ngrok-skip-browser-warning': 'true'},
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        if (await _controller.canGoBack()) {
          await _controller.goBack();
        }
      },
      child: Scaffold(
        backgroundColor: const Color(0xFFF8FAFC),
        body: SafeArea(
          child: Column(
            children: [
              if (_progress < 100)
                LinearProgressIndicator(
                  value: _progress / 100.0,
                  minHeight: 2.5,
                  color: const Color(0xFF0284C7),
                  backgroundColor: const Color(0xFFE2E8F0),
                ),
              Expanded(
                child: _hasError
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Card(
                            elevation: 0,
                            color: Colors.white,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                              side: const BorderSide(color: Color(0xFFE2E8F0)),
                            ),
                            child: Padding(
                              padding: const EdgeInsets.all(20),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.cloud_off, size: 42, color: Color(0xFF64748B)),
                                  const SizedBox(height: 12),
                                  const Text(
                                    'Không thể kết nối máy chủ ColdTrack',
                                    textAlign: TextAlign.center,
                                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                                  ),
                                  if (_errorText != null && _errorText!.isNotEmpty) ...[
                                    const SizedBox(height: 6),
                                    Text(
                                      _errorText!,
                                      textAlign: TextAlign.center,
                                      style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                                    ),
                                  ],
                                  const SizedBox(height: 16),
                                  SizedBox(
                                    width: double.infinity,
                                    child: FilledButton.icon(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: const Color(0xFF0284C7),
                                      ),
                                      onPressed: _loadHome,
                                      icon: const Icon(Icons.refresh),
                                      label: const Text('Thử lại'),
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  SizedBox(
                                    width: double.infinity,
                                    child: OutlinedButton.icon(
                                      onPressed: widget.onOpenServerSettings,
                                      icon: const Icon(Icons.settings_ethernet),
                                      label: const Text('Cài đặt máy chủ'),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      )
                    : WebViewWidget(controller: _controller),
              ),
              Container(
                height: 48,
                decoration: const BoxDecoration(
                  color: Colors.white,
                  border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _ToolbarButton(
                      icon: Icons.arrow_back,
                      label: 'Quay lại',
                      enabled: _canGoBack,
                      onTap: () async {
                        if (await _controller.canGoBack()) {
                          await _controller.goBack();
                        }
                      },
                    ),
                    _ToolbarButton(
                      icon: Icons.home_outlined,
                      label: 'Trang chủ',
                      onTap: _loadHome,
                    ),
                    if (_showNetworkShortcut)
                      _ToolbarButton(
                        icon: Icons.wifi,
                        label: 'Mạng ESP32',
                        onTap: () => _controller.loadRequest(
                          Uri.parse(widget.initialUrl).resolve('/mobile?network=1'),
                          headers: const {'ngrok-skip-browser-warning': 'true'},
                        ),
                      ),
                    _ToolbarButton(
                      icon: Icons.refresh,
                      label: 'Tải lại',
                      onTap: () => _controller.reload(),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ToolbarButton extends StatelessWidget {
  const _ToolbarButton({
    required this.icon,
    required this.label,
    required this.onTap,
    this.enabled = true,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final color = enabled ? const Color(0xFF0F172A) : const Color(0xFFCBD5E1);
    return InkWell(
      onTap: enabled ? onTap : null,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 19, color: color),
            Text(
              label,
              style: TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: color),
            ),
          ],
        ),
      ),
    );
  }
}
