import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_core/firebase_core.dart';

class FirestoreConfig {
  static bool _settingsApplied = false;

  /// Returns the configured FirebaseFirestore instance for the 'user-data' database.
  static FirebaseFirestore get instance {
    return FirebaseFirestore.instanceFor(
      app: Firebase.app(),
      databaseId: 'user-data',
    );
  }

  /// Enables unlimited offline cache/persistence so repeated reads and master
  /// catalogs serve immediately from local cache instead of blocking on network.
  static void configureSettings() {
    if (_settingsApplied) return;
    _settingsApplied = true;
    try {
      instance.settings = const Settings(
        persistenceEnabled: true,
        cacheSizeBytes: Settings.CACHE_SIZE_UNLIMITED,
      );
    } catch (_) {
      // Safe no-op if Firestore settings were already locked (e.g., hot restart or emulator).
    }
  }
}
