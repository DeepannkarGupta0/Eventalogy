import 'package:flutter/material.dart';

import '../../core/config/app_variant.dart';
import '../../core/theme/app_colors.dart';
import '../../services/auth_state_notifier.dart';

/// Shown when an account is opened in the wrong app variant.
class PartnerRequiredScreen extends StatelessWidget {
  const PartnerRequiredScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final partnerBuild = AppVariant.isPartner;
    return Scaffold(
      backgroundColor: AppColors.background,
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.smartphone_rounded,
                  size: 44,
                  color: AppColors.primary,
                ),
                const SizedBox(height: 16),
                Text(
                  partnerBuild ? 'Use your partner account' : 'Use the Partner app',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 20,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  partnerBuild
                      ? 'This is the Eventalogy Partner app for vendors and venues. Client and admin accounts should sign in from the Eventalogy app or web app.'
                      : 'Vendor and venue accounts use the Eventalogy Partner Android app. Client and admin accounts use this app.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 14,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 20),
                OutlinedButton(
                  onPressed: () => authStateNotifier.signOut(),
                  child: const Text('Sign out'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
