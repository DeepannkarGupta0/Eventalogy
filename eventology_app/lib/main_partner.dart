import 'package:flutter/material.dart';
import 'package:flutter_web_plugins/url_strategy.dart';
import 'package:firebase_core/firebase_core.dart';
import 'core/config/app_variant.dart';
import 'core/firebase/firebase_options.dart';
import 'core/firebase/emulator_config.dart';
import 'core/firebase/firestore_config.dart';
import 'core/theme/app_theme.dart';
import 'core/routing/app_router.dart';
import 'core/widgets/analytics_consent_banner.dart';
import 'services/analytics_service.dart';

/// Eventalogy Partner app entrypoint for vendors and venues.
/// Build with: flutter build apk -t lib/main_partner.dart
/// (or --dart-define=PARTNER_APP=true with lib/main.dart).
void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  usePathUrlStrategy();
  AppVariant.forcePartnerForEntrypoint();

  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
    if (EmulatorConfig.useEmulator) {
      EmulatorConfig.configure();
    } else {
      FirestoreConfig.configureSettings();
    }
    await AnalyticsService.instance.init();
    runApp(const EventalogyPartnerApp());
  } catch (e) {
    debugPrint('Firebase initialization failed: $e');
    runApp(const MaterialApp(
      home: Scaffold(
        body: Center(
          child: Text('Failed to initialize application.\nPlease restart.', textAlign: TextAlign.center),
        ),
      ),
    ));
  }
}

class EventalogyPartnerApp extends StatelessWidget {
  const EventalogyPartnerApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Eventalogy Partner',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.darkTheme,
      routerConfig: appRouter,
      builder: (context, child) => AnalyticsConsentBanner(
        child: child ?? const SizedBox.shrink(),
      ),
    );
  }
}
