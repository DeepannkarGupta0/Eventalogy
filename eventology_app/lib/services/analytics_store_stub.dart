import 'package:shared_preferences/shared_preferences.dart';

/// Persistent storage used on Android and other non-web targets. Consent and
/// session ids survive app restarts.
class AnalyticsStore {
  Future<String?> read(String key) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(key);
    } catch (_) {
      return null;
    }
  }

  Future<void> write(String key, String value) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(key, value);
    } catch (_) {}
  }
}

AnalyticsStore createAnalyticsStore() => AnalyticsStore();
