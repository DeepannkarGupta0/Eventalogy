import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:firebase_auth/firebase_auth.dart';

import '../../core/database/collections.dart';
import '../../core/firebase/firestore_config.dart';
import '../../core/theme/app_colors.dart';

import 'admin_locations_tab.dart';
import 'admin_equipment_tab.dart';
import 'admin_kits_tab.dart';
import 'admin_services_tab.dart';
import 'admin_vendors_tab.dart';
import 'admin_venues_tab.dart';
import 'admin_packages_tab.dart';
import 'admin_events_tab.dart';
import 'admin_enquiries_tab.dart';
import 'admin_bookings_tab.dart';
import 'admin_allocations_tab.dart';
import 'admin_payments_tab.dart';
import 'admin_reviews_tab.dart';
import 'admin_notifications_tab.dart';
import 'admin_audit_logs_tab.dart';
import 'admin_settings_tab.dart';
import 'admin_settlements_tab.dart';
import 'admin_users_tab.dart';
import 'admin_disputes_tab.dart';
import 'admin_ai_plans_tab.dart';
import 'admin_agent_logs_tab.dart';
import 'admin_design_quality_tab.dart';
import 'admin_plan_approvals_tab.dart';
import 'admin_analytics_tab.dart';

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  int _selectedConsoleIndex = 0;
  int _catalogSubIndex = 0;
  int _financeSubIndex = 0;
  int _opsSubIndex = 0;
  int _securitySubIndex = 0;

  bool _loadingMetrics = true;
  bool _metricsFailed = false;
  int _venuesCount = 0;
  int _vendorsCount = 0;
  int _pendingKycCount = 0;
  int _bookingsCount = 0;
  int _eventsCount = 0;
  int _disputesCount = 0;
  int _usersCount = 0;
  int _auditLogsCount = 0;

  static const List<String> _consoleTitles = [
    'Overview',
    'Catalog & KYC',
    'Finance',
    'Live operations',
    'Security & audit',
  ];

  static const List<IconData> _consoleIcons = [
    Icons.dashboard_outlined,
    Icons.storefront_outlined,
    Icons.account_balance_wallet_outlined,
    Icons.live_tv_outlined,
    Icons.security_outlined,
  ];

  @override
  void initState() {
    super.initState();
    _loadLiveMetrics();
  }

  Future<void> _loadLiveMetrics() async {
    if (!mounted) return;
    setState(() {
      _loadingMetrics = true;
      _metricsFailed = false;
    });
    try {
      final db = FirestoreConfig.instance;
      final results = await Future.wait([
        db.collection(Collections.venues).count().get(),
        db.collection(Collections.vendors).count().get(),
        db
            .collection(Collections.vendors)
            .where('verified', isEqualTo: false)
            .count()
            .get(),
        db.collection(Collections.bookings).count().get(),
        db.collection(Collections.events).count().get(),
        db.collection(Collections.disputes).count().get(),
        db.collection(Collections.users).count().get(),
        db.collection(Collections.auditLogs).count().get(),
      ]);
      if (!mounted) return;
      setState(() {
        _venuesCount = results[0].count ?? 0;
        _vendorsCount = results[1].count ?? 0;
        _pendingKycCount = results[2].count ?? 0;
        _bookingsCount = results[3].count ?? 0;
        _eventsCount = results[4].count ?? 0;
        _disputesCount = results[5].count ?? 0;
        _usersCount = results[6].count ?? 0;
        _auditLogsCount = results[7].count ?? 0;
        _loadingMetrics = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loadingMetrics = false;
        _metricsFailed = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 1024;

    return Scaffold(
      backgroundColor: AppColors.background,
      drawer: isDesktop ? null : _buildDrawer(),
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        scrolledUnderElevation: 0,
        automaticallyImplyLeading: false,
        leading: isDesktop
            ? null
            : Builder(
                builder: (drawerCtx) => IconButton(
                  tooltip: 'Open admin menu',
                  icon: const Icon(
                    Icons.menu_rounded,
                    color: AppColors.textPrimary,
                  ),
                  onPressed: () => Scaffold.of(drawerCtx).openDrawer(),
                ),
              ),
        title: Text(
          _consoleTitles[_selectedConsoleIndex],
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        actions: [
          if (_selectedConsoleIndex == 0)
            IconButton(
              tooltip: 'Refresh metrics',
              onPressed: _loadingMetrics ? null : _loadLiveMetrics,
              icon: _loadingMetrics
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: AppColors.primary,
                      ),
                    )
                  : const Icon(
                      Icons.refresh_rounded,
                      color: AppColors.textPrimary,
                      size: 21,
                    ),
            ),
          IconButton(
            tooltip: 'Sign out',
            onPressed: () => _confirmSignOut(context),
            icon: const Icon(
              Icons.logout_rounded,
              color: AppColors.textSecondary,
              size: 20,
            ),
          ),
          const SizedBox(width: 4),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.glassBorder),
        ),
      ),
      body: isDesktop
          ? Row(
              children: [
                _buildSideRail(),
                Expanded(child: _buildCurrentConsoleBody()),
              ],
            )
          : _buildCurrentConsoleBody(),
      bottomNavigationBar: isDesktop ? null : _buildBottomNav(),
    );
  }

  Future<void> _confirmSignOut(BuildContext context) async {
    final router = GoRouter.of(context);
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
          'You will need to sign in again to open the admin console.',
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
    if (confirmed != true) return;
    await FirebaseAuth.instance.signOut();
    if (mounted) {
      router.go('/login');
    }
  }

  Widget _buildSideRail() {
    return Container(
      width: 236,
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(right: BorderSide(color: AppColors.glassBorder)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(20, 22, 20, 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.admin_panel_settings_outlined,
                      color: AppColors.primary,
                      size: 22,
                    ),
                    SizedBox(width: 8),
                    Text(
                      'Eventalogy',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        letterSpacing: -0.2,
                      ),
                    ),
                  ],
                ),
                SizedBox(height: 4),
                Text(
                  'Admin console',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: AppColors.glassBorder),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
              children: [
                for (var i = 0; i < _consoleTitles.length; i++)
                  _buildRailItem(i),
              ],
            ),
          ),
          const Divider(height: 1, color: AppColors.glassBorder),
          Padding(
            padding: const EdgeInsets.all(10),
            child: _buildSideAction(
              icon: Icons.language_rounded,
              label: 'Back to website',
              onTap: () => context.go('/home'),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 0, 10, 12),
            child: _buildSideAction(
              icon: Icons.logout_rounded,
              label: 'Sign out',
              onTap: () => _confirmSignOut(context),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRailItem(int index) {
    final isSelected = _selectedConsoleIndex == index;
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Material(
        color: isSelected
            ? AppColors.primary.withValues(alpha: 0.12)
            : Colors.transparent,
        borderRadius: BorderRadius.circular(10),
        child: InkWell(
          onTap: () => setState(() => _selectedConsoleIndex = index),
          borderRadius: BorderRadius.circular(10),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            child: Row(
              children: [
                Icon(
                  _consoleIcons[index],
                  size: 19,
                  color: isSelected
                      ? AppColors.primary
                      : AppColors.textSecondary,
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: Text(
                    _consoleTitles[index],
                    style: TextStyle(
                      color: isSelected
                          ? AppColors.textPrimary
                          : AppColors.textSecondary,
                      fontSize: 13.5,
                      fontWeight: isSelected
                          ? FontWeight.w600
                          : FontWeight.w500,
                    ),
                  ),
                ),
                if (isSelected)
                  Container(
                    width: 4,
                    height: 18,
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildSideAction({
    required IconData icon,
    required String label,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          child: Row(
            children: [
              Icon(icon, size: 17, color: AppColors.textSecondary),
              const SizedBox(width: 10),
              Text(
                label,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBottomNav() {
    return Container(
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(top: BorderSide(color: AppColors.glassBorder)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          child: Row(
            children: [
              for (var i = 0; i < _consoleTitles.length; i++)
                Expanded(child: _buildBottomNavItem(i)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBottomNavItem(int index) {
    final isSelected = _selectedConsoleIndex == index;
    final shortLabels = const [
      'Overview',
      'Catalog',
      'Finance',
      'Live',
      'Security',
    ];
    return Semantics(
      selected: isSelected,
      button: true,
      label: _consoleTitles[index],
      child: InkWell(
        onTap: () => setState(() => _selectedConsoleIndex = index),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          constraints: const BoxConstraints(minHeight: 52),
          padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 6),
          decoration: BoxDecoration(
            color: isSelected
                ? AppColors.primary.withValues(alpha: 0.12)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                _consoleIcons[index],
                color: isSelected ? AppColors.primary : AppColors.textSecondary,
                size: 20,
              ),
              const SizedBox(height: 4),
              Text(
                shortLabels[index],
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: isSelected
                      ? AppColors.textPrimary
                      : AppColors.textSecondary,
                  fontSize: 11.5,
                  fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDrawer() {
    return Drawer(
      backgroundColor: AppColors.surface,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(20, 22, 20, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(
                        Icons.admin_panel_settings_outlined,
                        color: AppColors.primary,
                        size: 24,
                      ),
                      SizedBox(width: 8),
                      Text(
                        'Eventalogy Admin',
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  SizedBox(height: 4),
                  Text(
                    'Operations, finance and security tools',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 1, color: AppColors.glassBorder),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(10),
                children: [
                  for (var i = 0; i < _consoleTitles.length; i++)
                    _buildRailItem(i),
                ],
              ),
            ),
            const Divider(height: 1, color: AppColors.glassBorder),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                children: [
                  _buildSideAction(
                    icon: Icons.language_rounded,
                    label: 'Back to website',
                    onTap: () {
                      Navigator.pop(context);
                      context.go('/home');
                    },
                  ),
                  _buildSideAction(
                    icon: Icons.logout_rounded,
                    label: 'Sign out',
                    onTap: () {
                      Navigator.pop(context);
                      _confirmSignOut(context);
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCurrentConsoleBody() {
    switch (_selectedConsoleIndex) {
      case 0:
        return _buildOverview();
      case 1:
        return _buildCatalogConsole();
      case 2:
        return _buildFinanceConsole();
      case 3:
        return _buildLiveOpsConsole();
      case 4:
        return _buildSecurityConsole();
      default:
        return _buildOverview();
    }
  }

  // ── Overview ──────────────────────────────────────────────────────────

  Widget _buildOverview() {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 22, 20, 36),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1200),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Platform overview',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Live counts from the platform database.',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 13.5,
                ),
              ),
              const SizedBox(height: 18),
              if (_metricsFailed) _buildMetricsError() else _buildMetricsGrid(),
              const SizedBox(height: 28),
              const Text(
                'Jump to a console',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 12),
              LayoutBuilder(
                builder: (context, constraints) {
                  final columns = constraints.maxWidth >= 860 ? 2 : 1;
                  final spacing = 12.0;
                  final tileWidth = columns == 2
                      ? (constraints.maxWidth - spacing) / 2
                      : constraints.maxWidth;
                  final tiles = _buildConsoleTiles();
                  return Wrap(
                    spacing: spacing,
                    runSpacing: spacing,
                    children: [
                      for (final tile in tiles)
                        SizedBox(width: tileWidth, child: tile),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMetricsError() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.error.withValues(alpha: 0.4)),
      ),
      child: Wrap(
        spacing: 14,
        runSpacing: 12,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          const Icon(Icons.cloud_off_rounded, color: AppColors.error, size: 24),
          const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                "Couldn't load platform metrics",
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                ),
              ),
              SizedBox(height: 2),
              Text(
                'Check your connection and try again.',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
              ),
            ],
          ),
          OutlinedButton.icon(
            onPressed: _loadLiveMetrics,
            icon: const Icon(Icons.refresh_rounded, size: 16),
            label: const Text('Try again'),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.textPrimary,
              side: const BorderSide(color: AppColors.glassBorder),
              minimumSize: const Size(0, 44),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMetricsGrid() {
    final metrics = <_AdminMetric>[
      _AdminMetric(
        label: 'Venues',
        value: '$_venuesCount',
        icon: Icons.apartment_outlined,
      ),
      _AdminMetric(
        label: 'Vendors',
        value: '$_vendorsCount',
        icon: Icons.storefront_outlined,
      ),
      _AdminMetric(
        label: 'Vendors marked unverified',
        value: '$_pendingKycCount',
        icon: Icons.pending_actions_outlined,
        accent: AppColors.warning,
      ),
      _AdminMetric(
        label: 'Events',
        value: '$_eventsCount',
        icon: Icons.event_outlined,
      ),
      _AdminMetric(
        label: 'Bookings',
        value: '$_bookingsCount',
        icon: Icons.receipt_long_outlined,
      ),
      _AdminMetric(
        label: 'Disputes on file',
        value: '$_disputesCount',
        icon: Icons.gavel_outlined,
        accent: _disputesCount > 0 ? AppColors.warning : null,
      ),
      _AdminMetric(
        label: 'User accounts',
        value: '$_usersCount',
        icon: Icons.people_outline_rounded,
      ),
      _AdminMetric(
        label: 'Audit log entries',
        value: '$_auditLogsCount',
        icon: Icons.history_rounded,
      ),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final columns = width >= 960
            ? 4
            : width >= 560
            ? 2
            : 1;
        const spacing = 12.0;
        final cardWidth = (width - spacing * (columns - 1)) / columns;
        return Wrap(
          spacing: spacing,
          runSpacing: spacing,
          children: [
            for (final metric in metrics)
              SizedBox(width: cardWidth, child: _buildKpiCard(metric)),
          ],
        );
      },
    );
  }

  Widget _buildKpiCard(_AdminMetric metric) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 38,
            height: 38,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: AppColors.surfaceLighter,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: Icon(
              metric.icon,
              size: 19,
              color: metric.accent ?? AppColors.textSecondary,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _loadingMetrics ? '—' : metric.value,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    height: 1.1,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  metric.label,
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    height: 1.3,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _buildConsoleTiles() {
    return [
      _buildConsoleAccessTile(
        title: 'Catalog & KYC',
        subtitle: 'Review vendor verification and manage venues, services, packages and locations.',
        icon: Icons.storefront_outlined,
        meta: _loadingMetrics
            ? 'Vendor verification queue'
            : '$_pendingKycCount vendors awaiting verification',
        onTap: () => setState(() => _selectedConsoleIndex = 1),
      ),
      _buildConsoleAccessTile(
        title: 'Finance',
        subtitle: 'Approve settlement releases and inspect bookings, payments and allocations.',
        icon: Icons.account_balance_wallet_outlined,
        meta: _loadingMetrics
            ? 'Settlements & bookings'
            : '$_bookingsCount bookings',
        onTap: () => setState(() => _selectedConsoleIndex = 2),
      ),
      _buildConsoleAccessTile(
        title: 'Live operations',
        subtitle:
            'Monitor active events, enquiries, disputes and client reviews.',
        icon: Icons.live_tv_outlined,
        meta: _loadingMetrics
            ? 'Events & enquiries'
            : '$_disputesCount open disputes',
        onTap: () => setState(() => _selectedConsoleIndex = 3),
      ),
      _buildConsoleAccessTile(
        title: 'Security & audit',
        subtitle: 'Manage user roles, audit logs, AI plans, notifications and platform settings.',
        icon: Icons.security_outlined,
        meta: _loadingMetrics
            ? 'Users & audit logs'
            : '$_usersCount users · $_auditLogsCount log entries',
        onTap: () => setState(() => _selectedConsoleIndex = 4),
      ),
    ];
  }

  Widget _buildConsoleAccessTile({
    required String title,
    required String subtitle,
    required IconData icon,
    required String meta,
    required VoidCallback onTap,
  }) {
    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(11),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Icon(icon, color: AppColors.primary, size: 21),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13,
                        height: 1.4,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      meta,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const Icon(
                Icons.chevron_right_rounded,
                color: AppColors.textSecondary,
                size: 20,
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ── Console 1: Catalog & KYC ──────────────────────────────────────────

  Widget _buildCatalogConsole() {
    final subTabs = [
      'Vendors (KYC)',
      'Venues',
      'Services',
      'Packages',
      'Locations',
      'Equipment & Kits',
      'Kits',
    ];
    return Column(
      children: [
        _buildSubTabSelector(
          subTabs,
          _catalogSubIndex,
          (i) => setState(() => _catalogSubIndex = i),
        ),
        Expanded(
          child: switch (_catalogSubIndex) {
            0 => const AdminVendorsTab(),
            1 => const AdminVenuesTab(),
            2 => const AdminServicesTab(),
            3 => const AdminPackagesTab(),
            4 => const AdminLocationsTab(),
            5 => const AdminEquipmentTab(),
            _ => const AdminKitsTab(),
          },
        ),
      ],
    );
  }

  // ── Console 2: Finance ────────────────────────────────────────────────

  Widget _buildFinanceConsole() {
    final subTabs = [
      'Settlements',
      'Bookings & refunds',
      'Payments',
      'Allocations',
    ];
    return Column(
      children: [
        _buildSubTabSelector(
          subTabs,
          _financeSubIndex,
          (i) => setState(() => _financeSubIndex = i),
        ),
        Expanded(
          child: switch (_financeSubIndex) {
            0 => const AdminSettlementsTab(),
            1 => const AdminBookingsTab(),
            2 => const AdminPaymentsTab(),
            _ => const AdminAllocationsTab(),
          },
        ),
      ],
    );
  }

  // ── Console 3: Live operations ────────────────────────────────────────

  Widget _buildLiveOpsConsole() {
    final subTabs = [
      'Events',
      'Plan approvals',
      'Analytics',
      'Enquiries',
      'Disputes',
      'Client reviews',
    ];
    return Column(
      children: [
        _buildSubTabSelector(
          subTabs,
          _opsSubIndex,
          (i) => setState(() => _opsSubIndex = i),
        ),
        Expanded(
          child: switch (_opsSubIndex) {
            0 => const AdminEventsTab(),
            1 => const AdminPlanApprovalsTab(),
            2 => const AdminAnalyticsTab(),
            3 => const AdminEnquiriesTab(),
            4 => const AdminDisputesTab(),
            _ => const AdminReviewsTab(),
          },
        ),
      ],
    );
  }

  // ── Console 4: Security & audit ───────────────────────────────────────

  Widget _buildSecurityConsole() {
    final subTabs = [
      'Users & roles',
      'Audit logs',
      'AI plans',
      'Space planner QA',
      'Agent logs',
      'Notifications',
      'Settings',
    ];
    return Column(
      children: [
        _buildSubTabSelector(
          subTabs,
          _securitySubIndex,
          (i) => setState(() => _securitySubIndex = i),
        ),
        Expanded(
          child: switch (_securitySubIndex) {
            0 => const AdminUsersTab(),
            1 => const AdminAuditLogsTab(),
            2 => const AdminAiPlansTab(),
            3 => const AdminDesignQualityTab(),
            4 => const AdminAgentLogsTab(),
            5 => const AdminNotificationsTab(),
            _ => const AdminSettingsTab(),
          },
        ),
      ],
    );
  }

  Widget _buildSubTabSelector(
    List<String> tabs,
    int activeIndex,
    ValueChanged<int> onSelect,
  ) {
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            for (var index = 0; index < tabs.length; index++) ...[
              if (index > 0) const SizedBox(width: 6),
              _buildSubTabPill(
                label: tabs[index],
                isSelected: activeIndex == index,
                onTap: () => onSelect(index),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildSubTabPill({
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return Material(
      color: isSelected ? AppColors.primary : Colors.transparent,
      borderRadius: BorderRadius.circular(9),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(9),
        child: Container(
          constraints: const BoxConstraints(minHeight: 36),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(9),
            border: Border.all(
              color: isSelected ? AppColors.primary : AppColors.glassBorder,
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              color: isSelected ? Colors.black : AppColors.textSecondary,
              fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
              fontSize: 13,
            ),
          ),
        ),
      ),
    );
  }
}

class _AdminMetric {
  final String label;
  final String value;
  final IconData icon;
  final Color? accent;

  const _AdminMetric({
    required this.label,
    required this.value,
    required this.icon,
    this.accent,
  });
}
