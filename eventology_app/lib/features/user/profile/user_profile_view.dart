import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../services/firebase_auth_service.dart';
import '../../../services/auth_state_notifier.dart';
import '../../../services/client_mode_notifier.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../events/widgets/create_event_sheet.dart';

class UserProfileView extends StatelessWidget {
  const UserProfileView({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([authStateNotifier, clientModeNotifier]),
      builder: (context, _) {
        final role = authStateNotifier.role;
        final user = authStateNotifier.user;
        final isClientMode = clientModeNotifier.isClientMode;

        return Scaffold(
          backgroundColor: AppColors.background,
          appBar: AppBar(
            backgroundColor: AppColors.background,
            elevation: 0,
            title: Text(
              isClientMode ? 'Client Presentation' : 'Account',
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            centerTitle: true,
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
                  if (!isClientMode) ...[
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(12),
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
                                  user?.email ?? 'Eventology Workspace',
                                  style: const TextStyle(
                                    color: AppColors.textPrimary,
                                    fontSize: 14.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  role == 'admin'
                                      ? 'Administrator'
                                      : 'Corporate Event Planner',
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
                    const SizedBox(height: 16),
                  ],

                  // Client Mode Toggle Card
                  Material(
                    color: AppColors.surface,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                      side: BorderSide(
                        color: isClientMode
                            ? AppColors.primary.withValues(alpha: 0.45)
                            : AppColors.glassBorder,
                      ),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 4,
                      ),
                      child: SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        title: const Text(
                          'Client Mode',
                          style: TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 14.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        subtitle: const Text(
                          'Hide connectors, account settings, and admin controls during live client meetings.',
                          style: TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12,
                          ),
                        ),
                        value: isClientMode,
                        activeThumbColor: AppColors.primary,
                        onChanged: clientModeNotifier.setClientMode,
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),

                  _ProfileSection(
                    title: 'My Activity',
                    items: [
                      _ProfileItem(
                        icon: Icons.event_outlined,
                        label: 'My Events',
                        onTap: () => context.push('/my-events'),
                      ),
                      _ProfileItem(
                        icon: Icons.bookmark_border_rounded,
                        label: 'My Bookings',
                        subtitle: 'View bookings, receipts and payment checkout',
                        onTap: () => context.push('/my-bookings'),
                      ),
                      _ProfileItem(
                        icon: Icons.assignment_outlined,
                        label: 'My Enquiries',
                        subtitle: 'Track vendor & venue availability requests',
                        onTap: () => context.push('/my-enquiries'),
                      ),
                      _ProfileItem(
                        icon: Icons.add_circle_outline_rounded,
                        label: 'New Event Brief',
                        subtitle: 'Configure specs, BOM, floorplan & quotes',
                        onTap: () => CreateEventSheet.show(context),
                      ),
                      _ProfileItem(
                        icon: Icons.live_tv_outlined,
                        label: 'Live Run of Show',
                        subtitle: 'Day-of-event cue sheet & curfew sentinel',
                        onTap: () => context.push('/operations/live-ros'),
                      ),
                      _ProfileItem(
                        icon: Icons.apartment_outlined,
                        label: 'Curated Venues',
                        onTap: () => context.push('/venues'),
                      ),
                      _ProfileItem(
                        icon: Icons.groups_outlined,
                        label: 'Production Crews',
                        onTap: () => context.push('/vendors'),
                      ),
                    ],
                  ),

                  if (!isClientMode) ...[
                    const SizedBox(height: 20),
                    _ProfileSection(
                      title: 'Connectors & Account',
                      items: [
                        _ProfileItem(
                          icon: Icons.hub_outlined,
                          label: 'Connectors & Channels',
                          subtitle: 'WhatsApp, Instagram & AI MCP keys',
                          onTap: () => context.push('/connectors'),
                        ),
                        _ProfileItem(
                          icon: Icons.storefront_outlined,
                          label: 'Become a Partner',
                          subtitle: 'Onboard a venue or production crew',
                          onTap: () => context.push('/become-vendor'),
                        ),
                      ],
                    ),

                    if (role == 'admin') ...[
                      const SizedBox(height: 20),
                      _ProfileSection(
                        title: 'Administration',
                        items: [
                          _ProfileItem(
                            icon: Icons.admin_panel_settings_outlined,
                            label: 'Admin Dashboard',
                            subtitle: 'Manage vendors, events and platform',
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
                          label: 'Sign Out',
                          onTap: () async {
                            await FirebaseAuthService.signOut();
                          },
                          destructive: true,
                        ),
                      ],
                    ),

                    const SizedBox(height: 20),
                    _ProfileSection(
                      title: 'Developer Tools',
                      items: [
                        _ProfileItem(
                          icon: Icons.swap_horiz_rounded,
                          label: 'Switch to Vendor Dashboard',
                          subtitle: 'Preview vendor operational portal',
                          onTap: () {
                            authStateNotifier.setTestRole('vendor');
                            context.go('/vendor');
                          },
                        ),
                      ],
                    ),
                  ],

                  const SizedBox(height: 48),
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
            title.toUpperCase(),
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11,
              fontWeight: FontWeight.w600,
              letterSpacing: 1.0,
            ),
          ),
        ),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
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
                      indent: 56,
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
      borderRadius: BorderRadius.circular(12),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: AppColors.surfaceLighter,
                borderRadius: BorderRadius.circular(8),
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
                  if (subtitle != null)
                    Text(
                      subtitle!,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                ],
              ),
            ),
            const Icon(
              Icons.chevron_right_rounded,
              color: AppColors.textSecondary,
              size: 18,
            ),
          ],
        ),
      ),
    );
  }
}
