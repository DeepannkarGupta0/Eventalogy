import 'dart:async';
import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import 'analytics_store.dart';

/// First-party analytics with explicit consent. Events are sent only after the
/// user allows analytics. No form values or payment data are recorded.
class AnalyticsService {
  AnalyticsService._();

  static final AnalyticsService instance = AnalyticsService._();

  static const _consentKey = 'eventalogy_analytics_consent';
  static const _sessionKey = 'eventalogy_analytics_session';

  http.Client _client = http.Client();
  String? _baseUrl;
  final AnalyticsStore _store = createAnalyticsStore();
  bool? _consent;
  String? _sessionId;
  String? _lastScreen;

  /// Test hooks.
  void configureForTests({
    http.Client? client,
    String? baseUrl,
    bool? consent,
  }) {
    _client = client ?? http.Client();
    _baseUrl = baseUrl;
    _consent = consent;
    _lastScreen = null;
  }

  String get _origin => _baseUrl ?? ApiConfig.baseUrl;

  String get _surface => kIsWeb ? 'web_app' : 'android';

  Future<void> init() async {
    final storedConsent = await _store.read(_consentKey);
    if (storedConsent != null) {
      _consent = storedConsent == 'granted';
    } else if (_consent == null) {
      _consent = false;
    }
    _sessionId = await _store.read(_sessionKey);
    if (_sessionId == null || _sessionId!.isEmpty) {
      _sessionId =
          's_${DateTime.now().microsecondsSinceEpoch}_${identityHashCode(this)}';
      await _store.write(_sessionKey, _sessionId!);
    }
  }

  /// Returns 'granted', 'denied', or null when the user has not chosen yet.
  Future<String?> consentChoice() async {
    final stored = await _store.read(_consentKey);
    if (stored == 'granted' || stored == 'denied') return stored;
    return null;
  }

  Future<bool> hasConsent() async {
    if (_consent == null) {
      _consent = await _store.read(_consentKey) == 'granted';
      if (_consent == true) await init();
    }
    return _consent == true;
  }

  Future<void> setConsent(bool granted) async {
    _consent = granted;
    await _store.write(_consentKey, granted ? 'granted' : 'denied');
    if (granted) {
      await init();
      if (_lastScreen != null) {
        await track('screen_view',
            page: _lastScreen!, properties: {'path': _lastScreen!});
      }
    }
  }

  Future<void> track(
    String name, {
    String page = '',
    Map<String, dynamic> properties = const {},
  }) async {
    if (!await hasConsent()) return;
    await _send(name, page: page, properties: properties);
  }

  Future<void> logScreen(String route) async {
    _lastScreen = route;
    final consentGiven = await hasConsent();
    if (!consentGiven) return;
    await track('screen_view', page: route, properties: {'path': route});
  }

  Future<void> _send(
    String name, {
    required String page,
    Map<String, dynamic> properties = const {},
  }) async {
    try {
      String? token;
      try {
        token = await FirebaseAuth.instance.currentUser?.getIdToken();
      } catch (_) {}
      await _client
          .post(
            Uri.parse('$_origin/api/analytics/events'),
            headers: {
              'Content-Type': 'application/json',
              if (token != null) 'Authorization': 'Bearer $token',
            },
            body: jsonEncode({
              'name': name,
              'surface': _surface,
              'page': page,
              'sessionId': _sessionId ?? 'anonymous',
              'properties': {
                ...properties,
                'platform': kIsWeb ? 'web' : defaultTargetPlatform.name,
              },
            }),
          )
          .timeout(const Duration(seconds: 10));
    } catch (_) {
      // Analytics must never break the user flow.
    }
  }
}
