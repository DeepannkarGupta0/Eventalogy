import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../theme/app_colors.dart';
import '../../services/client_mode_notifier.dart';
import 'responsive_web_container.dart';

class WebFooter extends StatelessWidget {
  const WebFooter({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: clientModeNotifier,
      builder: (context, _) {
        final isClientMode = clientModeNotifier.isClientMode;

        return Container(
          width: double.infinity,
          decoration: const BoxDecoration(
            color: AppColors.background,
            border: Border(
              top: BorderSide(color: AppColors.glassBorder, width: 1),
            ),
          ),
          padding: const EdgeInsets.symmetric(vertical: 32),
          child: ResponsiveWebContainer(
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 24,
              runSpacing: 16,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 6,
                      height: 6,
                      decoration: const BoxDecoration(
                        color: AppColors.primary,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 8),
                    const Text(
                      'EVENTOLOGY',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 1.8,
                      ),
                    ),
                    const SizedBox(width: 16),
                    const Text(
                      'Corporate Event Production Studio',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
                Wrap(
                  spacing: 20,
                  runSpacing: 8,
                  children: [
                    _footerLink('Venues', () => context.go('/venues')),
                    _footerLink('Crews', () => context.go('/vendors')),
                    _footerLink('Events', () => context.go('/my-events')),
                    if (!isClientMode) ...[
                      _footerLink('Connectors', () => context.push('/connectors')),
                      _footerLink('Become a Partner', () => context.push('/become-vendor')),
                    ],
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _footerLink(String label, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(4),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        child: Text(
          label,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 12.5,
            fontWeight: FontWeight.w500,
          ),
        ),
      ),
    );
  }
}
