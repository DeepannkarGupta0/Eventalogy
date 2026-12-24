// ignore_for_file: avoid_web_libraries_in_flutter
import 'dart:html' as html;

/// Persistent localStorage-backed store for Flutter web.
class AnalyticsStore {
  Future<String?> read(String key) async {
    try {
      return html.window.localStorage[key];
    } catch (_) {
      return null;
    }
  }

  Future<void> write(String key, String value) async {
    try {
      html.window.localStorage[key] = value;
    } catch (_) {}
  }
}

AnalyticsStore createAnalyticsStore() => AnalyticsStore();
