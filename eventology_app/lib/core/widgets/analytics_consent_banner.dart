import 'package:flutter/material.dart';

import '../../services/analytics_service.dart';

/// Overlays the first-party analytics consent choice until the user decides.
class AnalyticsConsentBanner extends StatefulWidget {
  final Widget child;

  const AnalyticsConsentBanner({super.key, required this.child});

  @override
  State<AnalyticsConsentBanner> createState() => _AnalyticsConsentBannerState();
}

class _AnalyticsConsentBannerState extends State<AnalyticsConsentBanner> {
  bool? _consent;

  @override
  void initState() {
    super.initState();
    AnalyticsService.instance.consentChoice().then((value) async {
      final granted = value == 'granted';
      if (granted) await AnalyticsService.instance.init();
      if (!mounted) return;
      setState(() => _consent = value == null ? null : granted);
    });
  }

  Future<void> _decide(bool allow) async {
    await AnalyticsService.instance.setConsent(allow);
    if (!mounted) return;
    setState(() => _consent = allow);
  }

  @override
  Widget build(BuildContext context) {
    final showBanner = _consent == null;
    return Stack(
      children: [
        widget.child,
        if (showBanner)
          Positioned(
            left: 12,
            right: 12,
            bottom: 12,
            child: SafeArea(
              child: Material(
                color: const Color(0xFF17171C),
                elevation: 8,
                borderRadius: BorderRadius.circular(14),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Help improve Eventalogy',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Allow first-party analytics to see which pages and actions are useful. No ad trackers and no form data. You can say no and keep using the app.',
                        style: TextStyle(
                          color: Color(0xFFB9BBC6),
                          fontSize: 12.5,
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          TextButton(
                            onPressed: () => _decide(false),
                            child: const Text('No thanks'),
                          ),
                          const SizedBox(width: 6),
                          ElevatedButton(
                            onPressed: () => _decide(true),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFFD4AF37),
                              foregroundColor: Colors.black,
                            ),
                            child: const Text('Allow analytics'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
