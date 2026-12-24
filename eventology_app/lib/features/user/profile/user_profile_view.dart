import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../services/auth_state_notifier.dart';
import '../../../services/firebase_auth_service.dart';
import '../events/widgets/create_event_sheet.dart';

class UserProfileView extends StatelessWidget {
  const UserProfileView({super.key});

  String _roleLabel(String role) {
    switch (role.toLowerCase()) {
      case 'admin':
        return 'Administrator';
      case 'vendor':
        return 'Vendor';
      default:
        return 'Customer';
    }
  }

  Future<void> _confirmSignOut(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        backgroundColor: AppColors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text(
          'Sign out?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        content: const Text(
          'You will need to sign in again to see your events and bookings.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13.5,
            height: 1.45,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text(
              'Stay signed in',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.error,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(0, 44),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            child: const Text(
              'Sign out',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await FirebaseAuthService.signOut();
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: authStateNotifier,
      builder: (context, _) {
        final role = authStateNotifier.role;
        final user = authStateNotifier.user;

        return Scaffold(
          backgroundColor: AppColors.background,
          appBar: AppBar(
            backgroundColor: AppColors.background,
            elevation: 0,
            scrolledUnderElevation: 0,
            title: const Text(
              'Account',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            bottom: const PreferredSize(
              preferredSize: Size.fromHeight(1),
              child: Divider(height: 1, color: AppColors.glassBorder),
            ),
          ),
          body: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: ResponsiveWebContainer(
              maxWidth: 760,
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 22,
                          backgroundColor: AppColors.surfaceLighter,
                          child: Text(
                            (user?.email?.isNotEmpty == true)
                                ? user!.email![0].toUpperCase()
                                : 'E',
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                              color: AppColors.textPrimary,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user?.email ?? 'Eventalogy account',
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 14.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                _roleLabel(role),
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 12.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  _ProfileSection(
                    title: 'Planning',
                    items: [
                      _ProfileItem(
                        icon: Icons.event_outlined,
                        label: 'My events',
                        subtitle: 'Plans, files and details you have started',
                        onTap: () => context.push('/my-events'),
                      ),
                      _ProfileItem(
                        icon: Icons.bookmark_border_rounded,
                        label: 'My bookings',
                        subtitle: 'Bookings, receipts and payments',
                        onTap: () => context.push('/my-bookings'),
                      ),
                      _ProfileItem(
                        icon: Icons.assignment_outlined,
                        label: 'My enquiries',
                        subtitle:
                            'Quotes from venues and vendors after admin approval',
                        onTap: () => context.push('/my-enquiries'),
                      ),
                      _ProfileItem(
                        icon: Icons.hourglass_top_rounded,
                        label: 'Plan approvals',
                        subtitle: 'Plans sent for admin review',
                        onTap: () => context.push('/plan-approvals'),
                      ),
                      _ProfileItem(
                        icon: Icons.bookmark_added_outlined,
                        label: 'Shortlist',
                        subtitle: 'Venues and vendors saved for your plan',
                        onTap: () => context.push('/shortlist'),
                      ),
                      _ProfileItem(
                        icon: Icons.add_circle_outline_rounded,
                        label: 'New event brief',
                        subtitle: 'Set event details and get an instant plan',
                        onTap: () => CreateEventSheet.show(context),
                      ),
                      _ProfileItem(
                        icon: Icons.live_tv_outlined,
                        label: 'Live run of show',
                        subtitle: 'Day-of-event schedule and timings',
                        onTap: () => context.push('/operations/live-ros'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  _ProfileSection(
                    title: 'Browse',
                    items: [
                      _ProfileItem(
                        icon: Icons.apartment_outlined,
                        label: 'Venues',
                        onTap: () => context.push('/venues'),
                      ),
                      _ProfileItem(
                        icon: Icons.groups_outlined,
                        label: 'Vendors',
                        onTap: () => context.push('/vendors'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  _ProfileSection(
                    title: 'Account',
                    items: [
                      _ProfileItem(
                        icon: Icons.chat_bubble_outline_rounded,
                        label: 'Messaging channels',
                        subtitle: 'Connect WhatsApp or Instagram',
                        onTap: () => context.push('/link-whatsapp'),
                      ),
                      _ProfileItem(
                        icon: Icons.storefront_outlined,
                        label: 'Become a partner',
                        subtitle: 'List a venue or production service',
                        onTap: () => context.push('/become-vendor'),
                      ),
                    ],
                  ),
                  if (role.toLowerCase() == 'admin') ...[
                    const SizedBox(height: 20),
                    _ProfileSection(
                      title: 'Administration',
                      items: [
                        _ProfileItem(
                          icon: Icons.admin_panel_settings_outlined,
                          label: 'Admin console',
                          subtitle:
                              'Manage vendors, venues, events and payments',
                          onTap: () => context.push('/admin'),
                          accent: true,
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 20),
                  _ProfileSection(
                    title: 'Session',
                    items: [
                      _ProfileItem(
                        icon: Icons.logout_rounded,
                        label: 'Sign out',
                        onTap: () => _confirmSignOut(context),
                        destructive: true,
                      ),
                    ],
                  ),
                  const SizedBox(height: 40),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _ProfileSection extends StatelessWidget {
  final String title;
  final List<_ProfileItem> items;

  const _ProfileSection({required this.title, required this.items});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text(
            title,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: items.asMap().entries.map((entry) {
              final idx = entry.key;
              final item = entry.value;
              return Column(
                children: [
                  item,
                  if (idx < items.length - 1)
                    const Divider(
                      height: 1,
                      color: AppColors.glassBorder,
                      indent: 60,
                    ),
                ],
              );
            }).toList(),
          ),
        ),
      ],
    );
  }
}

class _ProfileItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final String? subtitle;
  final VoidCallback onTap;
  final bool destructive;
  final bool accent;

  const _ProfileItem({
    required this.icon,
    required this.label,
    this.subtitle,
    required this.onTap,
    this.destructive = false,
    this.accent = false,
  });

  @override
  Widget build(BuildContext context) {
    final color = destructive
        ? AppColors.error
        : accent
        ? AppColors.primary
        : AppColors.textPrimary;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: AppColors.surfaceLighter,
                borderRadius: BorderRadius.circular(9),
                border: Border.all(color: AppColors.glassBorder),
              ),
              child: Icon(icon, color: color, size: 18),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      color: color,
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  if (subtitle != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      subtitle!,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                        height: 1.35,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const Icon(
              Icons.chevron_right_rounded,
              color: AppColors.textSecondary,
              size: 19,
            ),
          ],
        ),
      ),
    );
  }
}
