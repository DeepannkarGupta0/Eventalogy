import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/web_nav_bar.dart';
import '../events/widgets/create_event_sheet.dart';

class UserShellScreen extends StatefulWidget {
  final StatefulNavigationShell navigationShell;

  const UserShellScreen({super.key, required this.navigationShell});

  static UserShellScreenState of(BuildContext context) {
    return context.findAncestorStateOfType<UserShellScreenState>()!;
  }

  static UserShellScreenState? maybeOf(BuildContext context) {
    return context.findAncestorStateOfType<UserShellScreenState>();
  }

  @override
  State<UserShellScreen> createState() => UserShellScreenState();
}

class UserShellScreenState extends State<UserShellScreen> {
  void changeTab(int index) {
    widget.navigationShell.goBranch(
      index,
      initialLocation: index == widget.navigationShell.currentIndex,
    );
  }

  int _desktopNavIndex(int shellIndex) {
    switch (shellIndex) {
      case 0:
        return 0; // Workspace
      case 1:
        return 3; // Crews
      case 2:
        return 1; // Planner
      default:
        return -1;
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      extendBody: false,
      appBar: isDesktop
          ? WebNavBar(
              currentIndex: _desktopNavIndex(
                widget.navigationShell.currentIndex,
              ),
              onTabSelected: changeTab,
            )
          : null,
      body: widget.navigationShell,
      bottomNavigationBar: isDesktop
          ? null
          : Container(
              padding: EdgeInsets.only(
                bottom: MediaQuery.of(context).padding.bottom + 12,
                top: 12,
                left: 20,
                right: 20,
              ),
              decoration: const BoxDecoration(
                color: AppColors.background,
                border: Border(
                  top: BorderSide(color: AppColors.glassBorder, width: 1),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  _buildNavItem(0, Icons.workspaces_outlined, 'Workspace'),
                  _buildNavItem(1, Icons.groups_outlined, 'Crews'),
                  _buildFab(context),
                  _buildNavItem(2, Icons.tune_rounded, 'Planner'),
                  _buildNavItem(3, Icons.person_outline_rounded, 'Account'),
                ],
              ),
            ),
    );
  }

  Widget _buildNavItem(int index, IconData icon, String label) {
    final isSelected = widget.navigationShell.currentIndex == index;
    return Semantics(
      button: true,
      selected: isSelected,
      label: '$label tab',
      child: Tooltip(
        message: label,
        child: GestureDetector(
          onTap: () => changeTab(index),
          behavior: HitTestBehavior.opaque,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            child: SizedBox(
              width: 58,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    icon,
                    color: isSelected
                        ? AppColors.primary
                        : AppColors.textSecondary,
                    size: 22,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    label,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: isSelected
                          ? FontWeight.w600
                          : FontWeight.w500,
                      color: isSelected
                          ? AppColors.textPrimary
                          : AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildFab(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Create new event',
      child: Tooltip(
        message: 'Create new event',
        child: GestureDetector(
          onTap: () => CreateEventSheet.show(context),
          child: Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AppColors.primary,
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.add, color: Colors.black, size: 22),
          ),
        ),
      ),
    );
  }
}
