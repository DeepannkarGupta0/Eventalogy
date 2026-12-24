import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import '../../../core/config/api_config.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../core/widgets/web_nav_bar.dart';

/// Lets customers connect WhatsApp and Instagram to their Eventalogy account.
class WhatsAppLinkScreen extends StatefulWidget {
  final http.Client? httpClient;
  final Future<String?> Function()? tokenProvider;

  const WhatsAppLinkScreen({super.key, this.httpClient, this.tokenProvider});

  @override
  State<WhatsAppLinkScreen> createState() => _WhatsAppLinkScreenState();
}

class _WhatsAppLinkScreenState extends State<WhatsAppLinkScreen> {
  late final http.Client _client;

  final _waFormKey = GlobalKey<FormState>();
  final _phoneCtrl = TextEditingController();
  final _waTokenCtrl = TextEditingController();
  bool _waLoading = false;
  bool _waCodeSent = false;
  bool _waLinked = false;
  String? _waError;

  bool _igLoading = false;
  bool _igLinked = false;
  bool _igUnlinkLoading = false;
  bool? _igConfigured;
  String? _igExternalId;
  String? _igCode;
  String? _igError;

  @override
  void initState() {
    super.initState();
    _client = widget.httpClient ?? http.Client();
    _loadInstagramStatus();
  }

  Future<void> _loadInstagramStatus() async {
    try {
      final idToken = await _getToken();
      if (idToken == null || idToken.isEmpty) return;
      final headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $idToken',
      };
      final statusRes = await _client.get(
        Uri.parse('${ApiConfig.baseUrl}/api/instagram/status'),
        headers: headers,
      );
      final statusData = _decodeBody(statusRes.body);
      if (statusRes.statusCode == 200 && statusData != null) {
        if (mounted) {
          setState(() => _igConfigured = statusData['configured'] == true);
        }
      }
      final linkedRes = await _client.get(
        Uri.parse('${ApiConfig.baseUrl}/api/omnichannel/linked-identities'),
        headers: headers,
      );
      final linkedData = _decodeBody(linkedRes.body);
      if (linkedRes.statusCode == 200 &&
          linkedData != null &&
          linkedData['identities'] is List) {
        for (final raw in linkedData['identities'] as List) {
          if (raw is! Map) continue;
          if (raw['channel'] == 'instagram' && raw['status'] == 'linked') {
            if (mounted) {
              setState(() {
                _igLinked = true;
                _igExternalId = raw['externalId']?.toString();
              });
            }
            break;
          }
        }
      }
    } catch (_) {
      // Setup status is best-effort; linking still works without it.
    }
  }

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _waTokenCtrl.dispose();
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

  Map<String, dynamic>? _decodeBody(String body) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map) return Map<String, dynamic>.from(decoded);
    } catch (_) {}
    return null;
  }

  String _serverError(Map<String, dynamic>? data, String fallback) {
    final raw = data?['error']?.toString().trim() ?? '';
    return raw.isEmpty ? fallback : raw;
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

      final data = _decodeBody(response.body);
      if (!mounted) return;
      if (response.statusCode == 200) {
        setState(() {
          _waCodeSent = true;
          _waLoading = false;
        });
      } else {
        setState(() {
          _waError = _serverError(
            data,
            "Couldn't send a verification code. Check the number and try again.",
          );
          _waLoading = false;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _waError =
            "Couldn't reach the server. Check your connection and try again.";
        _waLoading = false;
      });
    }
  }

  Future<void> _confirmWhatsAppLink() async {
    final code = _waTokenCtrl.text.trim();
    if (code.isEmpty) {
      setState(() => _waError = 'Enter the confirmation code from WhatsApp.');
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

      final data = _decodeBody(response.body);
      if (!mounted) return;
      if (response.statusCode == 200) {
        setState(() {
          _waLinked = true;
          _waLoading = false;
        });
      } else {
        setState(() {
          _waError = _serverError(
            data,
            "That code didn't work. Request a new code and try again.",
          );
          _waLoading = false;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _waError =
            "Couldn't reach the server. Check your connection and try again.";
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

      final data = _decodeBody(response.body);
      if (!mounted) return;
      if (response.statusCode == 200) {
        setState(() {
          _igCode = data?['token']?.toString();
          _igLoading = false;
        });
      } else {
        setState(() {
          _igError = _serverError(
            data,
            "Couldn't create an Instagram code. Try again in a moment.",
          );
          _igLoading = false;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _igError =
            "Couldn't reach the server. Check your connection and try again.";
        _igLoading = false;
      });
    }
  }

  void _copyText(String text, String message) {
    Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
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
              scrolledUnderElevation: 0,
              title: const Text(
                'Messaging channels',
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
      body: SingleChildScrollView(
        padding: EdgeInsets.symmetric(vertical: isDesktop ? 36 : 22),
        child: ResponsiveWebContainer(
          maxWidth: 820,
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Messaging channels',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.4,
                ),
              ),
              const SizedBox(height: 6),
              const Text(
                'Connect WhatsApp or Instagram to share event updates and approve quotes without opening the app.',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 14,
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 24),
              _buildWhatsAppCard(),
              const SizedBox(height: 16),
              _buildInstagramCard(),
              const SizedBox(height: 32),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildWhatsAppCard() {
    return _ChannelCard(
      icon: Icons.chat_bubble_outline_rounded,
      title: 'WhatsApp',
      subtitle: 'Get event updates, reply to questions and approve quotes on WhatsApp.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_waLinked)
            const _StatusBanner(
              text: 'WhatsApp is linked. You can now message the Eventalogy assistant on WhatsApp.',
              isError: false,
            )
          else if (!_waCodeSent) ...[
            Form(
              key: _waFormKey,
              child: TextFormField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 14,
                ),
                decoration: const InputDecoration(
                  labelText: 'WhatsApp number',
                  helperText: 'Include your country code, for example +91.',
                  helperStyle: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                  ),
                ),
                validator: (v) {
                  if (v == null || v.trim().isEmpty) {
                    return 'Enter your WhatsApp number';
                  }
                  if (v.replaceAll(RegExp(r'\D'), '').length < 10) {
                    return 'Enter a valid phone number with country code';
                  }
                  return null;
                },
              ),
            ),
            const SizedBox(height: 16),
            if (_waError != null) ...[
              _StatusBanner(text: _waError!, isError: true),
              const SizedBox(height: 12),
            ],
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _waLoading ? null : _initiateWhatsAppLink,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.black,
                  elevation: 0,
                  minimumSize: const Size(0, 46),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
                child: _waLoading
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.black,
                        ),
                      )
                    : const Text(
                        'Send code',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
              ),
            ),
          ] else ...[
            const Text(
              '1. Send "Hi" to the Eventalogy WhatsApp number from this phone.\n'
              '2. Paste the confirmation code you receive below.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13.5,
                height: 1.5,
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _waTokenCtrl,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 14,
              ),
              decoration: const InputDecoration(
                labelText: 'Confirmation code',
                hintText: 'Paste the code from WhatsApp',
              ),
            ),
            const SizedBox(height: 14),
            if (_waError != null) ...[
              _StatusBanner(text: _waError!, isError: true),
              const SizedBox(height: 12),
            ],
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                OutlinedButton(
                  onPressed: _waLoading
                      ? null
                      : () => setState(() {
                          _waCodeSent = false;
                          _waError = null;
                          _waTokenCtrl.clear();
                        }),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.textPrimary,
                    side: const BorderSide(color: AppColors.glassBorder),
                    minimumSize: const Size(0, 46),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: const Text('Use a different number'),
                ),
                ElevatedButton(
                  onPressed: _waLoading ? null : _confirmWhatsAppLink,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    minimumSize: const Size(0, 46),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: _waLoading
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.black,
                          ),
                        )
                      : const Text(
                          'Link WhatsApp',
                          style: TextStyle(fontWeight: FontWeight.w600),
                        ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Future<void> _unlinkInstagram() async {
    if (_igExternalId == null || _igExternalId!.isEmpty) return;
    setState(() {
      _igUnlinkLoading = true;
      _igError = null;
    });
    try {
      final idToken = await _getToken();
      final response = await _client.post(
        Uri.parse('${ApiConfig.baseUrl}/api/omnichannel/unlink'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $idToken',
        },
        body: jsonEncode({
          'channel': 'instagram',
          'externalId': _igExternalId,
        }),
      );
      final data = _decodeBody(response.body);
      if (!mounted) return;
      if (response.statusCode == 200) {
        setState(() {
          _igLinked = false;
          _igExternalId = null;
          _igUnlinkLoading = false;
        });
      } else {
        setState(() {
          _igError = _serverError(data, "Couldn't unlink Instagram.");
          _igUnlinkLoading = false;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _igError = "Couldn't reach the server. Try again.";
        _igUnlinkLoading = false;
      });
    }
  }

  Widget _buildInstagramCard() {
    return _ChannelCard(
      icon: Icons.alternate_email_rounded,
      title: 'Instagram',
      subtitle: 'Create a short-lived code and send it to us in a direct message to connect your profile.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_igLinked) ...[
            const _StatusBanner(
              text: 'Instagram is linked. You can DM the Eventalogy assistant for event updates.',
              isError: false,
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              key: const Key('unlink_instagram_btn'),
              onPressed: _igUnlinkLoading ? null : _unlinkInstagram,
              icon: _igUnlinkLoading
                  ? const SizedBox(
                      width: 15,
                      height: 15,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.link_off_rounded, size: 17),
              label: const Text(
                'Unlink Instagram',
                style: TextStyle(fontWeight: FontWeight.w500),
              ),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                minimumSize: const Size(0, 44),
              ),
            ),
          ] else ...[
            if (_igConfigured == false) ...[
              const _StatusBanner(
                text: 'Instagram assistant is not enabled on the server yet. You can generate a code now; DMs will work after admin adds Instagram credentials.',
                isError: true,
              ),
              const SizedBox(height: 12),
            ],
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
                    tooltip: 'Copy code',
                    onPressed: () =>
                        _copyText(_igCode!, 'Instagram code copied.'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            const Text(
              'Send this code in an Instagram DM to the Eventalogy account within 15 minutes.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.4,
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
                    width: 15,
                    height: 15,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AppColors.primary,
                    ),
                  )
                : Icon(
                    _igCode == null
                        ? Icons.key_outlined
                        : Icons.refresh_rounded,
                    size: 17,
                  ),
            label: Text(
              _igCode == null ? 'Generate code' : 'Generate a new code',
              style: const TextStyle(fontWeight: FontWeight.w500),
            ),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.textPrimary,
              side: const BorderSide(color: AppColors.glassBorder),
              minimumSize: const Size(0, 46),
              padding: const EdgeInsets.symmetric(horizontal: 18),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
          ],
        ],
      ),
    );
  }
}

class _ChannelCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Widget child;

  const _ChannelCard({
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
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Icon(icon, color: AppColors.primary, size: 20),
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
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13,
                        height: 1.4,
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
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            isError ? Icons.error_outline_rounded : Icons.check_circle_outline,
            color: color,
            size: 18,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: TextStyle(color: color, fontSize: 13, height: 1.4),
            ),
          ),
        ],
      ),
    );
  }
}
