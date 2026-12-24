/// Build-time app split.
///
/// Customer build (default): clients and admins, Android + web.
/// Partner build (`main_partner.dart` or `--dart-define=PARTNER_APP=true`):
/// one Android app for both vendors and venues.
class AppVariant {
  AppVariant._();

  static const bool partnerCompileFlag = bool.fromEnvironment(
    'PARTNER_APP',
    defaultValue: false,
  );

  static bool _isPartner = partnerCompileFlag;

  static bool get isPartner => _isPartner;

  static void initFromEnvironment() {
    _isPartner = partnerCompileFlag;
  }

  static void forcePartnerForEntrypoint() {
    _isPartner = true;
  }
}
