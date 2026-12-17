# Eventology App (`eventology_app`)

Unified multiplatform Flutter application (Web, Android, iOS) for **Eventology** — powering client discovery, the AI/deterministic Production Studio, Vendor Portal, and Admin Governance.

## Prerequisites

- **Flutter SDK:** `^3.24.0` (Dart SDK `^3.13.3`)
- **Android Studio / Xcode** (for native mobile builds)

## Key Architecture

- `lib/main.dart` — App bootstrap with `usePathUrlStrategy()` for clean HTML5 URLs on Web.
- `lib/core/config/api_config.dart` — Backend API base URL configuration (`API_URL` `--dart-define`).
- `lib/core/routing/app_router.dart` — `go_router` routes and role-based auth guards.
- `lib/features/` — `admin/`, `user/`, and `vendor/` feature modules.
- `lib/services/` — Firebase Auth, Cloud Firestore, Escrow, and RFQ API clients.
- `firestore.rules` — Production Firestore security rules.

## Local Development

```bash
flutter pub get

# Run on Web (Chrome)
flutter run -d chrome --dart-define=API_URL=http://localhost:3000

# Run on Android
flutter run -d android --dart-define=API_URL=https://eventology-backend-kffn.onrender.com
```

## Production Builds

```bash
# Web bundle (e.g. for hosting under /studio/ or standalone)
flutter build web --release --dart-define=API_URL=https://eventology-backend-kffn.onrender.com

# Android APK / App Bundle
flutter build apk --release --dart-define=API_URL=https://eventology-backend-kffn.onrender.com
flutter build appbundle --release --dart-define=API_URL=https://eventology-backend-kffn.onrender.com
```

## Verification

```bash
dart analyze
flutter test
```
