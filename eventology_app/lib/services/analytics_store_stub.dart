/// Session-scoped storage used on Android and other non-web targets.
/// Consent is therefore asked again on each app launch there.
class AnalyticsStore {
  final Map<String, String> _memory = {};
  Future<String?> read(String key) async => _memory[key];
  Future<void> write(String key, String value) async {
    _memory[key] = value;
  }
}

AnalyticsStore createAnalyticsStore() => AnalyticsStore();
