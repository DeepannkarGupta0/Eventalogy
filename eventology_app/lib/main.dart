import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'core/firebase/firebase_options.dart';
import 'core/firebase/emulator_config.dart';
import 'core/firebase/firestore_config.dart';
import 'core/theme/app_theme.dart';
import 'core/config/app_variant.dart';
import 'core/routing/app_router.dart';
import 'core/widgets/analytics_consent_banner.dart';
import 'services/analytics_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Default hash URL strategy works when the studio is hosted under /studio/.
  AppVariant.initFromEnvironment();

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
    runApp(const EventalogyApp());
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

class EventalogyApp extends StatelessWidget {
  const EventalogyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Eventalogy | Event Venues, Vendors & Planning',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.darkTheme,
      routerConfig: appRouter,
      builder: (context, child) => AnalyticsConsentBanner(
        child: child ?? const SizedBox.shrink(),
      ),
    );
  }
}
