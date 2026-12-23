import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../services/firebase_auth_service.dart';

/// Shared multi-provider Firebase Auth actions used by LoginScreen & SignupScreen:
/// Google Sign-In, Phone OTP (SMS), Apple, GitHub, Microsoft, and Guest (Anonymous).
class AuthProviderButtons extends StatefulWidget {
  final bool isBusy;
  final ValueChanged<bool> onBusyChanged;
  final bool showGuestOption;

  const AuthProviderButtons({
    super.key,
    required this.isBusy,
    required this.onBusyChanged,
    this.showGuestOption = true,
  });

  @override
  State<AuthProviderButtons> createState() => _AuthProviderButtonsState();
}

class _AuthProviderButtonsState extends State<AuthProviderButtons> {
  Future<void> _runSocial(SocialAuthProviderType type) async {
    if (widget.isBusy) return;
    widget.onBusyChanged(true);
    try {
      await FirebaseAuthService.signInWithSocial(type);
    } catch (_) {
      _showSnack(
        "Couldn't sign in with that provider. Check your connection and try again.",
        isError: true,
      );
    } finally {
      if (mounted) widget.onBusyChanged(false);
    }
  }

  Future<void> _runGuest() async {
    if (widget.isBusy) return;
    widget.onBusyChanged(true);
    try {
      await FirebaseAuthService.signInAsGuest();
    } catch (_) {
      _showSnack(
        "Couldn't start a guest session. Check your connection and try again.",
        isError: true,
      );
    } finally {
      if (mounted) widget.onBusyChanged(false);
    }
  }

  Future<void> _openPhoneOtpDialog() async {
    if (widget.isBusy) return;
    final phoneCtrl = TextEditingController();
    final otpCtrl = TextEditingController();
    PhoneVerificationSession? session;
    bool sending = false;
    String? inlineError;

    await showDialog<void>(
      context: context,
      builder: (dialogCtx) {
        return StatefulBuilder(
          builder: (ctx, setDialogState) {
            return AlertDialog(
              backgroundColor: AppColors.surface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(20),
                side: BorderSide(
                  color: AppColors.textPrimary.withValues(alpha: 0.12),
                ),
              ),
              title: const Text(
                'Phone OTP Sign-In',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.bold,
                ),
              ),
              content: SizedBox(
                width: 360,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      session == null
                          ? 'Enter your mobile number (10-digit Indian numbers default to +91).'
                          : 'Enter the 6-digit SMS code sent to ${phoneCtrl.text.trim()}.',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: phoneCtrl,
                      enabled: session == null && !sending,
                      keyboardType: TextInputType.phone,
                      style: const TextStyle(color: AppColors.textPrimary),
                      decoration: InputDecoration(
                        hintText: '+91 9876543210',
                        hintStyle: const TextStyle(
                          color: AppColors.textSecondary,
                        ),
                        prefixIcon: const Icon(
                          Icons.phone_outlined,
                          color: AppColors.primary,
                        ),
                        filled: true,
                        fillColor: Colors.black.withValues(alpha: 0.35),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                    if (session != null) ...[
                      const SizedBox(height: 12),
                      TextField(
                        controller: otpCtrl,
                        enabled: !sending,
                        keyboardType: TextInputType.number,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          letterSpacing: 4,
                        ),
                        decoration: InputDecoration(
                          hintText: '6-digit OTP',
                          hintStyle: const TextStyle(
                            color: AppColors.textSecondary,
                            letterSpacing: 0,
                          ),
                          prefixIcon: const Icon(
                            Icons.sms_outlined,
                            color: AppColors.primary,
                          ),
                          filled: true,
                          fillColor: Colors.black.withValues(alpha: 0.35),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide.none,
                          ),
                        ),
                      ),
                    ],
                    if (inlineError != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        inlineError!,
                        style: const TextStyle(
                          color: AppColors.error,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: sending
                      ? null
                      : () => Navigator.of(dialogCtx).pop(),
                  child: const Text(
                    'Cancel',
                    style: TextStyle(color: AppColors.textSecondary),
                  ),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                  ),
                  onPressed: sending
                      ? null
                      : () async {
                          setDialogState(() {
                            sending = true;
                            inlineError = null;
                          });
                          try {
                            if (session == null) {
                              final started =
                                  await FirebaseAuthService.startPhoneSignIn(
                                    phoneCtrl.text,
                                  );
                              if (started.autoSignedIn && dialogCtx.mounted) {
                                Navigator.of(dialogCtx).pop();
                                return;
                              }
                              setDialogState(() {
                                session = started;
                                sending = false;
                              });
                            } else {
                              await FirebaseAuthService.verifyPhoneOtp(
                                session: session!,
                                smsCode: otpCtrl.text,
                              );
                              if (dialogCtx.mounted)
                                Navigator.of(dialogCtx).pop();
                            }
                          } catch (_) {
                            setDialogState(() {
                              sending = false;
                              inlineError = "Couldn't verify that code. Check the number and try again.";
                            });
                          }
                        },
                  child: sending
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.black,
                          ),
                        )
                      : Text(session == null ? 'Send OTP' : 'Verify & Sign In'),
                ),
              ],
            );
          },
        );
      },
    );

    phoneCtrl.dispose();
    otpCtrl.dispose();
  }

  void _showSnack(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? AppColors.error : AppColors.primary,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Primary Google Sign-In
        SizedBox(
          width: double.infinity,
          height: 52,
          child: OutlinedButton(
            onPressed: widget.isBusy
                ? null
                : () => _runSocial(SocialAuthProviderType.google),
            style: OutlinedButton.styleFrom(
              side: BorderSide(
                color: AppColors.textPrimary.withValues(alpha: 0.14),
              ),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
              backgroundColor: AppColors.textPrimary.withValues(alpha: 0.06),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 24,
                  height: 24,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: AppColors.textPrimary,
                    shape: BoxShape.circle,
                  ),
                  child: const Text(
                    'G',
                    style: TextStyle(
                      color: Colors.black,
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                const Text(
                  'Continue with Google',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),

        // Additional Firebase Sign-In Methods (Phone OTP, Apple, GitHub, Microsoft)
        Row(
          children: [
            Expanded(
              child: Divider(
                color: AppColors.textPrimary.withValues(alpha: 0.1),
              ),
            ),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 10),
              child: Text(
                'OR SIGN IN WITH',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.6,
                ),
              ),
            ),
            Expanded(
              child: Divider(
                color: AppColors.textPrimary.withValues(alpha: 0.1),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),

        Wrap(
          spacing: 8,
          runSpacing: 8,
          alignment: WrapAlignment.center,
          children: [
            _ProviderMiniButton(
              icon: Icons.phone_android_rounded,
              label: 'Phone OTP',
              onTap: widget.isBusy ? null : _openPhoneOtpDialog,
            ),
            _ProviderMiniButton(
              icon: Icons.apple,
              label: 'Apple',
              onTap: widget.isBusy
                  ? null
                  : () => _runSocial(SocialAuthProviderType.apple),
            ),
            _ProviderMiniButton(
              icon: Icons.code_rounded,
              label: 'GitHub',
              onTap: widget.isBusy
                  ? null
                  : () => _runSocial(SocialAuthProviderType.github),
            ),
            _ProviderMiniButton(
              icon: Icons.grid_view_rounded,
              label: 'Microsoft',
              onTap: widget.isBusy
                  ? null
                  : () => _runSocial(SocialAuthProviderType.microsoft),
            ),
          ],
        ),

        if (widget.showGuestOption) ...[
          const SizedBox(height: 10),
          TextButton.icon(
            onPressed: widget.isBusy ? null : _runGuest,
            icon: const Icon(
              Icons.person_outline_rounded,
              size: 16,
              color: AppColors.textSecondary,
            ),
            label: const Text(
              'Continue as Guest',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _ProviderMiniButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  const _ProviderMiniButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: onTap,
      icon: Icon(icon, size: 16, color: AppColors.textPrimary),
      label: Text(
        label,
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontSize: 12,
          fontWeight: FontWeight.w500,
        ),
      ),
      style: OutlinedButton.styleFrom(
        side: BorderSide(color: AppColors.textPrimary.withValues(alpha: 0.12)),
        backgroundColor: AppColors.textPrimary.withValues(alpha: 0.04),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }
}
