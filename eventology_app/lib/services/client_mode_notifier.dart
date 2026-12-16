import 'package:flutter/foundation.dart';

/// Tracks whether the planner is presenting live to a corporate client.
///
/// When [isClientMode] is true, internal account, admin, vendor-onboarding,
/// and connector/developer controls are hidden from the studio chrome.
class ClientModeNotifier extends ChangeNotifier {
  bool _isClientMode = false;

  bool get isClientMode => _isClientMode;

  void toggle() {
    _isClientMode = !_isClientMode;
    notifyListeners();
  }

  void setClientMode(bool value) {
    if (_isClientMode != value) {
      _isClientMode = value;
      notifyListeners();
    }
  }
}

final clientModeNotifier = ClientModeNotifier();
