import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../theme/app_colors.dart';
import '../../services/auth_state_notifier.dart';
import '../../services/client_mode_notifier.dart';
import '../../features/user/events/widgets/create_event_sheet.dart';

class WebNavBar extends StatelessWidget implements PreferredSizeWidget {
  final int currentIndex;
  final ValueChanged<int>? onTabSelected;

  const WebNavBar({super.key, this.currentIndex = 0, this.onTabSelected});

  @override
  Size get preferredSize => const Size.fromHeight(64);

  bool locationIsSpacePlan(BuildContext context) {
    try {
      return GoRouterState.of(context).matchedLocation
          .startsWith('/design-studio');
    } catch (_) {
      return false;
    }
  }

  int _resolveActiveIndex(BuildContext context) {
    String location = '';
    try {
      location = GoRouterState.of(context).matchedLocation;
    } catch (_) {
      location = '';
    }
    if (location == '/' || location.startsWith('/home')) return 0;
    if (location.startsWith('/planner') || location.startsWith('/ai-chat')) {
      return 1;
    }
    if (location.startsWith('/design-studio')) {
      return -1;
    }
    if (location.startsWith('/venues')) return 2;
    if (location.startsWith('/vendors')) return 3;
    if (location.startsWith('/my-events') ||
        location.startsWith('/my-bookings') ||
        location.startsWith('/my-enquiries')) {
      return 4;
    }
    return currentIndex;
  }

  @override
  Widget build(BuildContext context) {
    final activeIndex = _resolveActiveIndex(context);

    return ListenableBuilder(
      listenable: Listenable.merge([authStateNotifier, clientModeNotifier]),
      builder: (context, _) {
        final isAuthenticated = authStateNotifier.isAuthenticated;
        final role = authStateNotifier.role;
        final isClientMode = clientModeNotifier.isClientMode;

        return Container(
          height: 64,
          padding: const EdgeInsets.symmetric(horizontal: 24),
          decoration: const BoxDecoration(
            color: AppColors.background,
            border: Border(
              bottom: BorderSide(color: AppColors.glassBorder, width: 1),
            ),
          ),
          child: Row(
            children: [
              // ── Brand Wordmark ──────────────────────────────────────
              InkWell(
                onTap: () {
                  if (onTabSelected != null) {
                    onTabSelected!(0);
                  } else {
                    context.go('/home');
                  }
                },
                borderRadius: BorderRadius.circular(8),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 4,
                    vertical: 6,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 8,
                        height: 8,
                        decoration: const BoxDecoration(
                          color: AppColors.primary,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 10),
                      const Text(
                        'EVENTALOGY',
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 2.0,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(width: 24),

              // ── 5 Clean Navigation Destinations ─────────────────────
              Expanded(
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _buildNavLink(
                        label: 'Workspace',
                        isActive: activeIndex == 0,
                        onTap: () {
                          if (onTabSelected != null) {
                            onTabSelected!(0);
                          } else {
                            context.go('/home');
                          }
                        },
                      ),
                      const SizedBox(width: 4),
                      _buildNavLink(
                        label: 'Planner',
                        isActive: activeIndex == 1,
                        onTap: () {
                          if (onTabSelected != null) {
                            onTabSelected!(2);
                          } else {
                            context.go('/planner');
                          }
                        },
                      ),
                      const SizedBox(width: 4),
                      _buildNavLink(
                        label: 'Space Plan',
                        isActive: locationIsSpacePlan(context),
                        onTap: () => context.go('/design-studio'),
                      ),
                      const SizedBox(width: 4),
                      _buildNavLink(
                        label: 'Venues',
                        isActive: activeIndex == 2,
                        onTap: () => context.go('/venues'),
                      ),
                      const SizedBox(width: 4),
                      _buildNavLink(
                        label: 'Crews',
                        isActive: activeIndex == 3,
                        onTap: () {
                          if (onTabSelected != null) {
                            onTabSelected!(1);
                          } else {
                            context.go('/vendors');
                          }
                        },
                      ),
                      const SizedBox(width: 4),
                      _buildNavLink(
                        label: 'Events',
                        isActive: activeIndex == 4,
                        onTap: () => context.go('/my-events'),
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(width: 12),

              // ── Right Action Area ───────────────────────────────────
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _ClientModeToggle(
                    isClientMode: isClientMode,
                    onTap: clientModeNotifier.toggle,
                  ),

                  if (!isClientMode) ...[
                    const SizedBox(width: 10),
                    if (!isAuthenticated)
                      TextButton(
                        onPressed: () => context.push('/login'),
                        style: TextButton.styleFrom(
                          foregroundColor: AppColors.textSecondary,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                        ),
                        child: const Text(
                          'Sign In',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      )
                    else
                      _AccountMenuButton(role: role),
                  ],

                  const SizedBox(width: 10),
                  ElevatedButton.icon(
                    onPressed: () => CreateEventSheet.show(context),
                    icon: const Icon(Icons.add, size: 16),
                    label: const Text(
                      'New Event',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.black,
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildNavLink({
    required String label,
    required bool isActive,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: isActive ? AppColors.surfaceLighter : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (isActive) ...[
              Container(
                width: 5,
                height: 5,
                decoration: const BoxDecoration(
                  color: AppColors.primary,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 7),
            ],
            Text(
              label,
              style: TextStyle(
                color: isActive
                    ? AppColors.textPrimary
                    : AppColors.textSecondary,
                fontSize: 13,
                fontWeight: isActive ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AccountMenuButton extends StatelessWidget {
  final String? role;

  const _AccountMenuButton({this.role});

  @override
  Widget build(BuildContext context) {
    return PopupMenuButton<String>(
      tooltip: 'Account & Connectors',
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      onSelected: (value) async {
        switch (value) {
          case 'connectors':
            context.push('/connectors');
            break;
          case 'ai_chat':
            context.push('/ai-chat');
            break;
          case 'bookings':
            context.push('/my-bookings');
            break;
          case 'enquiries':
            context.push('/my-enquiries');
            break;
          case 'shortlist':
            context.push('/shortlist');
            break;
          case 'plan_approvals':
            context.push('/plan-approvals');
            break;
          case 'admin':
            context.push('/admin');
            break;
          case 'vendor':
            context.push('/vendor');
            break;
          case 'signout':
            await authStateNotifier.signOut();
            if (context.mounted) {
              context.go('/home');
            }
            break;
        }
      },
      itemBuilder: (context) => [
        const PopupMenuItem(
          value: 'ai_chat',
          child: _MenuItemLabel(
            icon: Icons.auto_awesome_outlined,
            label: 'AI Workspace',
          ),
        ),
        const PopupMenuItem(
          value: 'bookings',
          child: _MenuItemLabel(
            icon: Icons.receipt_long_outlined,
            label: 'My Bookings',
          ),
        ),
        const PopupMenuItem(
          value: 'enquiries',
          child: _MenuItemLabel(
            icon: Icons.assignment_outlined,
            label: 'My Enquiries',
          ),
        ),
        const PopupMenuItem(
          value: 'plan_approvals',
          child: _MenuItemLabel(
            icon: Icons.hourglass_top_rounded,
            label: 'Plan Approvals',
          ),
        ),
        const PopupMenuItem(
          value: 'shortlist',
          child: _MenuItemLabel(
            icon: Icons.bookmark_added_outlined,
            label: 'Shortlist',
          ),
        ),
        if (role == 'admin')
          const PopupMenuItem(
            value: 'admin',
            child: _MenuItemLabel(
              icon: Icons.admin_panel_settings_outlined,
              label: 'Admin Dashboard',
            ),
          )
        else if (role == 'vendor')
          const PopupMenuItem(
            value: 'vendor',
            child: _MenuItemLabel(
              icon: Icons.storefront_outlined,
              label: 'Vendor Hub',
            ),
          ),
        const PopupMenuDivider(),
        const PopupMenuItem(
          value: 'signout',
          child: _MenuItemLabel(icon: Icons.logout_rounded, label: 'Sign Out'),
        ),
      ],
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: AppColors.glassBorder),
        ),
        child: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.person_outline_rounded,
              size: 16,
              color: AppColors.textSecondary,
            ),
            SizedBox(width: 4),
            Icon(
              Icons.keyboard_arrow_down_rounded,
              size: 15,
              color: AppColors.textSecondary,
            ),
          ],
        ),
      ),
    );
  }
}

class _MenuItemLabel extends StatelessWidget {
  final IconData icon;
  final String label;

  const _MenuItemLabel({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 16, color: AppColors.textSecondary),
        const SizedBox(width: 10),
        Text(
          label,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 13,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }
}

class _ClientModeToggle extends StatelessWidget {
  final bool isClientMode;
  final VoidCallback onTap;

  const _ClientModeToggle({required this.isClientMode, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: isClientMode
          ? 'Client Mode active — internal account & admin controls hidden'
          : 'Enable Client Mode for live client presentations',
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
          decoration: BoxDecoration(
            color: isClientMode ? AppColors.surfaceLighter : AppColors.surface,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(
              color: isClientMode
                  ? AppColors.primary.withValues(alpha: 0.45)
                  : AppColors.glassBorder,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 6,
                height: 6,
                decoration: BoxDecoration(
                  color: isClientMode
                      ? AppColors.primary
                      : AppColors.textSecondary,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 7),
              Text(
                isClientMode ? 'Client Mode' : 'Present',
                style: TextStyle(
                  color: isClientMode
                      ? AppColors.textPrimary
                      : AppColors.textSecondary,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
