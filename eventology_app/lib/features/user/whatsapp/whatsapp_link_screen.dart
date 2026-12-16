import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/config/api_config.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../core/widgets/web_nav_bar.dart';
import '../../../services/client_mode_notifier.dart';

/// Connectors & Channels Hub for linking WhatsApp, Instagram, and AI MCP clients.
///
/// Serves both `/link-whatsapp` (backwards-compatible) and `/connectors`.
class WhatsAppLinkScreen extends StatefulWidget {
  final http.Client? httpClient;
  final Future<String?> Function()? tokenProvider;

  const WhatsAppLinkScreen({
    super.key,
    this.httpClient,
    this.tokenProvider,
  });

  @override
  State<WhatsAppLinkScreen> createState() => _WhatsAppLinkScreenState();
}

class _WhatsAppLinkScreenState extends State<WhatsAppLinkScreen> {
  late final http.Client _client;

  // WhatsApp state
  final _waFormKey = GlobalKey<FormState>();
  final _phoneCtrl = TextEditingController();
  final _waTokenCtrl = TextEditingController();
  bool _waLoading = false;
  bool _waCodeSent = false;
  String? _waError;
  String? _waSuccess;

  // Instagram state
  bool _igLoading = false;
  String? _igCode;
  String? _igExpiresAt;
  String? _igError;

  // MCP Connector state
  final _keyNameCtrl = TextEditingController(text: 'Eventology Studio');
  bool _mcpLoading = false;
  String? _mcpToken;
  String? _mcpError;
  String _selectedAiClient = 'Antigravity';

  static const List<String> _aiClients = [
    'Antigravity',
    'Claude',
    'Gemini',
    'OpenCode',
    'Kimi',
    'MiniMax',
  ];

  @override
  void initState() {
    super.initState();
    _client = widget.httpClient ?? http.Client();
  }

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _waTokenCtrl.dispose();
    _keyNameCtrl.dispose();
    if (widget.httpClient == null) {
      _client.close();
    }
    super.dispose();
  }

  Future<String?> _getToken() async {
    if (widget.tokenProvider != null) {
      return widget.tokenProvider!();
    }
    try {
      return await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {
      return null;
    }
  }

  Future<void> _initiateWhatsAppLink() async {
    if (!_waFormKey.currentState!.validate()) return;

    setState(() {
      _waLoading = true;
      _waError = null;
    });

    try {
      final idToken = await _getToken();
      final response = await _client.post(
        Uri.parse('${ApiConfig.baseUrl}/api/whatsapp/initiate-link'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $idToken',
        },
        body: jsonEncode({'phoneNumber': _phoneCtrl.text.trim()}),
      );

      final data = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode == 200) {
        setState(() {
          _waCodeSent = true;
          _waLoading = false;
        });
      } else {
        setState(() {
          _waError = data['error'] as String? ?? 'Failed to initiate linking.';
          _waLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _waError = 'Network error: $e';
        _waLoading = false;
      });
    }
  }

  Future<void> _confirmWhatsAppLink() async {
    final code = _waTokenCtrl.text.trim();
    if (code.isEmpty) {
      setState(() => _waError = 'Please enter the confirmation code.');
      return;
    }

    setState(() {
      _waLoading = true;
      _waError = null;
    });

    try {
      final idToken = await _getToken();
      final response = await _client.post(
        Uri.parse('${ApiConfig.baseUrl}/api/whatsapp/link'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $idToken',
        },
        body: jsonEncode({'token': code}),
      );

      final data = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode == 200) {
        setState(() {
          _waSuccess =
              'WhatsApp linked. You can now send event briefs and approve quotes on WhatsApp.';
          _waLoading = false;
        });
      } else {
        setState(() {
          _waError = data['error'] as String? ?? 'Linking failed.';
          _waLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _waError = 'Network error: $e';
        _waLoading = false;
      });
    }
  }

  Future<void> _generateInstagramCode() async {
    setState(() {
      _igLoading = true;
      _igError = null;
    });

    try {
      final idToken = await _getToken();
      final response = await _client.post(
        Uri.parse('${ApiConfig.baseUrl}/api/omnichannel/generate-link-token'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $idToken',
        },
        body: jsonEncode({'channel': 'instagram'}),
      );

      final data = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode == 200) {
        setState(() {
          _igCode = data['token'] as String?;
          _igExpiresAt = data['expiresAt']?.toString();
          _igLoading = false;
        });
      } else {
        setState(() {
          _igError =
              data['error'] as String? ?? 'Failed to generate Instagram code.';
          _igLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _igError = 'Network error: $e';
        _igLoading = false;
      });
    }
  }

  Future<void> _generateMcpKey() async {
    setState(() {
      _mcpLoading = true;
      _mcpError = null;
    });

    try {
      final idToken = await _getToken();
      final name = _keyNameCtrl.text.trim().isNotEmpty
          ? _keyNameCtrl.text.trim()
          : 'Eventology Studio';

      final response = await _client.post(
        Uri.parse('${ApiConfig.baseUrl}/api/connectors/keys'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $idToken',
        },
        body: jsonEncode({'name': name}),
      );

      final data = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode == 200 || response.statusCode == 201) {
        final rawKey = (data['apiKey'] ?? data['token']) as String?;
        setState(() {
          _mcpToken = rawKey;
          _mcpLoading = false;
        });
      } else {
        setState(() {
          _mcpError =
              data['error'] as String? ?? 'Failed to generate MCP API key.';
          _mcpLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _mcpError = 'Network error: $e';
        _mcpLoading = false;
      });
    }
  }

  String _mcpConfigSnippet() {
    final token = _mcpToken ?? '<YOUR_EVT_MCP_KEY>';
    final baseUrl = ApiConfig.baseUrl;

    switch (_selectedAiClient) {
      case 'Antigravity':
      case 'Gemini':
        return const JsonEncoder.withIndent('  ').convert({
          'mcpServers': {
            'eventology': {
              'serverUrl': '$baseUrl/mcp',
              'headers': {'Authorization': 'Bearer $token'},
            },
          },
        });
      case 'Claude':
        return const JsonEncoder.withIndent('  ').convert({
          'mcpServers': {
            'eventology': {
              'command': 'npx',
              'args': ['-y', '@eventology/mcp'],
              'env': {
                'EVENTOLOGY_API_URL': baseUrl,
                'EVENTOLOGY_API_KEY': token,
              },
            },
          },
        });
      case 'OpenCode':
        return const JsonEncoder.withIndent('  ').convert({
          'mcp': {
            'eventology': {
              'type': 'remote',
              'url': '$baseUrl/mcp',
              'headers': {'Authorization': 'Bearer $token'},
            },
          },
        });
      case 'Kimi':
      case 'MiniMax':
      default:
        return const JsonEncoder.withIndent('  ').convert({
          'mcpServers': {
            'eventology': {
              'url': '$baseUrl/mcp',
              'transport': 'streamable-http',
              'headers': {'Authorization': 'Bearer $token'},
            },
          },
        });
    }
  }

  void _copyText(String text, String message) {
    Clipboard.setData(ClipboardData(text: text));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: isDesktop
          ? const WebNavBar(currentIndex: -1)
          : AppBar(
              backgroundColor: AppColors.background,
              elevation: 0,
              title: const Text(
                'Connectors & Channels',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              iconTheme: const IconThemeData(color: AppColors.textPrimary),
              bottom: const PreferredSize(
                preferredSize: Size.fromHeight(1),
                child: Divider(height: 1, color: AppColors.glassBorder),
              ),
            ),
      body: ListenableBuilder(
        listenable: clientModeNotifier,
        builder: (context, _) {
          if (clientModeNotifier.isClientMode) {
            return Center(
              child: ResponsiveWebContainer(
                maxWidth: 540,
                child: Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: AppColors.surface,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.glassBorder),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.visibility_off_outlined,
                        color: AppColors.textSecondary,
                        size: 32,
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'Hidden in Client Mode',
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Personal messaging channels and MCP API keys are hidden while Client Mode is active.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 13,
                        ),
                      ),
                      const SizedBox(height: 18),
                      OutlinedButton(
                        onPressed: () =>
                            clientModeNotifier.setClientMode(false),
                        child: const Text('Exit Client Mode'),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }

          return SingleChildScrollView(
            padding: const EdgeInsets.symmetric(vertical: 28),
            child: ResponsiveWebContainer(
              maxWidth: 820,
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Connect Eventology to your messaging channels and AI tools.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 24),
                  _buildWhatsAppCard(),
                  const SizedBox(height: 16),
                  _buildInstagramCard(),
                  const SizedBox(height: 16),
                  _buildMcpCard(),
                  const SizedBox(height: 32),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildWhatsAppCard() {
    return _QuietCard(
      icon: Icons.chat_bubble_outline_rounded,
      title: 'WhatsApp',
      subtitle:
          'Capture event briefs, check status, and approve quotes from WhatsApp.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_waSuccess != null) ...[
            _StatusBanner(text: _waSuccess!, isError: false),
          ] else if (!_waCodeSent) ...[
            Form(
              key: _waFormKey,
              child: TextFormField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: AppColors.textPrimary, fontSize: 14),
                decoration: const InputDecoration(
                  labelText: 'WhatsApp Number',
                  hintText: '+91 98765 43210',
                ),
                validator: (v) {
                  if (v == null || v.trim().isEmpty) {
                    return 'Enter your phone number';
                  }
                  if (v.replaceAll(RegExp(r'\D'), '').length < 10) {
                    return 'Enter a valid phone number';
                  }
                  return null;
                },
              ),
            ),
            const SizedBox(height: 14),
            if (_waError != null) ...[
              _StatusBanner(text: _waError!, isError: true),
              const SizedBox(height: 12),
            ],
            ElevatedButton(
              onPressed: _waLoading ? null : _initiateWhatsAppLink,
              child: _waLoading
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.black,
                      ),
                    )
                  : const Text('Send Verification Prompt'),
            ),
          ] else ...[
            const Text(
              '1. Send "Hi" to the Eventology WhatsApp number.\n'
              '2. Paste the confirmation code received on WhatsApp below.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.5,
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _waTokenCtrl,
              style: const TextStyle(color: AppColors.textPrimary, fontSize: 14),
              decoration: const InputDecoration(
                labelText: 'Confirmation Code',
                hintText: 'Paste code from WhatsApp',
              ),
            ),
            const SizedBox(height: 14),
            if (_waError != null) ...[
              _StatusBanner(text: _waError!, isError: true),
              const SizedBox(height: 12),
            ],
            Row(
              children: [
                OutlinedButton(
                  onPressed: () => setState(() {
                    _waCodeSent = false;
                    _waError = null;
                  }),
                  child: const Text('Back'),
                ),
                const SizedBox(width: 12),
                ElevatedButton(
                  onPressed: _waLoading ? null : _confirmWhatsAppLink,
                  child: _waLoading
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.black,
                          ),
                        )
                      : const Text('Link WhatsApp'),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildInstagramCard() {
    return _QuietCard(
      icon: Icons.alternate_email_rounded,
      title: 'Instagram',
      subtitle:
          'Generate a 15-minute linking code and DM @eventology to connect your profile.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_igCode != null) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: AppColors.surfaceLighter,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.glassBorder),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: SelectableText(
                      _igCode!,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontFamily: 'monospace',
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(
                      Icons.copy_rounded,
                      size: 18,
                      color: AppColors.primary,
                    ),
                    tooltip: 'Copy Instagram Code',
                    onPressed: () =>
                        _copyText(_igCode!, 'Instagram code copied.'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Text(
              _igExpiresAt != null
                  ? 'DM this code to @eventology within 15 minutes (expires $_igExpiresAt).'
                  : 'DM this code to @eventology on Instagram within 15 minutes.',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (_igError != null) ...[
            _StatusBanner(text: _igError!, isError: true),
            const SizedBox(height: 12),
          ],
          OutlinedButton.icon(
            onPressed: _igLoading ? null : _generateInstagramCode,
            icon: _igLoading
                ? const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AppColors.primary,
                    ),
                  )
                : const Icon(Icons.key_outlined, size: 16),
            label: Text(
              _igCode == null
                  ? 'Generate LNK-IG Code'
                  : 'Regenerate LNK-IG Code',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMcpCard() {
    final snippet = _mcpConfigSnippet();

    return _QuietCard(
      icon: Icons.hub_outlined,
      title: 'AI Connectors (MCP)',
      subtitle:
          'Generate an evt_mcp_ token and connect Eventology to Antigravity, Claude, Gemini, OpenCode, Kimi, or MiniMax.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _keyNameCtrl,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: const InputDecoration(
                    labelText: 'Key Label',
                    hintText: 'Eventology Studio',
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 12,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              ElevatedButton(
                onPressed: _mcpLoading ? null : _generateMcpKey,
                child: _mcpLoading
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.black,
                        ),
                      )
                    : Text(_mcpToken == null ? 'Generate Key' : 'New Key'),
              ),
            ],
          ),
          if (_mcpError != null) ...[
            const SizedBox(height: 12),
            _StatusBanner(text: _mcpError!, isError: true),
          ],
          if (_mcpToken != null) ...[
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: AppColors.surfaceLighter,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.glassBorder),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: SelectableText(
                      _mcpToken!,
                      style: const TextStyle(
                        color: AppColors.primary,
                        fontFamily: 'monospace',
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(
                      Icons.copy_rounded,
                      size: 17,
                      color: AppColors.textPrimary,
                    ),
                    tooltip: 'Copy API Key',
                    onPressed: () =>
                        _copyText(_mcpToken!, 'MCP API key copied.'),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 18),
          const Text(
            'Client Config (mcp.json)',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: _aiClients.map((client) {
              final active = _selectedAiClient == client;
              return InkWell(
                onTap: () => setState(() => _selectedAiClient = client),
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 11,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: active
                        ? AppColors.surfaceHighlight
                        : AppColors.surfaceLighter,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: active
                          ? AppColors.primary.withValues(alpha: 0.5)
                          : AppColors.glassBorder,
                    ),
                  ),
                  child: Text(
                    client,
                    style: TextStyle(
                      color: active
                          ? AppColors.textPrimary
                          : AppColors.textSecondary,
                      fontSize: 12,
                      fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.background,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '$_selectedAiClient config',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    InkWell(
                      onTap: () => _copyText(
                        snippet,
                        '$_selectedAiClient MCP config copied.',
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.copy_rounded,
                            size: 14,
                            color: AppColors.primary,
                          ),
                          SizedBox(width: 5),
                          Text(
                            'Copy JSON',
                            style: TextStyle(
                              color: AppColors.primary,
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                SelectableText(
                  snippet,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontFamily: 'monospace',
                    fontSize: 12,
                    height: 1.45,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _QuietCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Widget child;

  const _QuietCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Icon(icon, color: AppColors.textPrimary, size: 18),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          const Divider(height: 1, color: AppColors.glassBorder),
          const SizedBox(height: 18),
          child,
        ],
      ),
    );
  }
}

class _StatusBanner extends StatelessWidget {
  final String text;
  final bool isError;

  const _StatusBanner({required this.text, required this.isError});

  @override
  Widget build(BuildContext context) {
    final color = isError ? AppColors.error : AppColors.success;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          Icon(
            isError ? Icons.error_outline : Icons.check_circle_outline,
            color: color,
            size: 18,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: TextStyle(color: color, fontSize: 12.5),
            ),
          ),
        ],
      ),
    );
  }
}
