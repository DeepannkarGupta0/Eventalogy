import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';

import '../../core/database/collections.dart';
import '../../core/firebase/firestore_config.dart';
import '../../core/theme/app_colors.dart';
import 'admin_widgets.dart';

class AdminUsersTab extends StatefulWidget {
  const AdminUsersTab({super.key});

  @override
  State<AdminUsersTab> createState() => _AdminUsersTabState();
}

class _AdminUsersTabState extends State<AdminUsersTab> {
  String _searchQuery = '';
  String _roleFilter = 'all';

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _updateUserRole(String uid, String newRole) async {
    try {
      await FirestoreConfig.instance.collection(Collections.users).doc(uid).set(
        {'role': newRole, 'updatedAt': FieldValue.serverTimestamp()},
        SetOptions(merge: true),
      );
      _showMessage('Role updated to ${_roleLabel(newRole)}.');
    } catch (_) {
      _showMessage(
        "Couldn't update this role. Check your connection and try again.",
      );
    }
  }

  Future<void> _toggleActive(String uid, bool currentActive) async {
    try {
      await FirestoreConfig.instance.collection(Collections.users).doc(uid).set(
        {'isActive': !currentActive, 'updatedAt': FieldValue.serverTimestamp()},
        SetOptions(merge: true),
      );
      _showMessage(currentActive ? 'User disabled.' : 'User enabled.');
    } catch (_) {
      _showMessage(
        "Couldn't update this user. Check your connection and try again.",
      );
    }
  }

  Future<void> _confirmRoleChange({
    required String uid,
    required String name,
    required String newRole,
  }) async {
    final confirmed = await showAdminConfirm(
      context,
      title: newRole == 'admin'
          ? 'Make $name an admin?'
          : 'Change role to ${_roleLabel(newRole)}?',
      message: newRole == 'admin'
          ? 'Admins can open this console, manage vendors, approve settlements and change other users. Only continue if this person needs full access.'
          : 'This changes what $name can see and do in Eventalogy immediately.',
      confirmLabel: 'Change role',
      destructive: newRole == 'admin',
    );
    if (confirmed) await _updateUserRole(uid, newRole);
  }

  Future<void> _confirmToggleActive({
    required String uid,
    required String name,
    required bool isActive,
  }) async {
    final confirmed = await showAdminConfirm(
      context,
      title: isActive ? 'Disable $name?' : 'Enable $name?',
      message: isActive
          ? 'The account stays on record but this person will not be able to sign in or use Eventalogy until re-enabled.'
          : 'This person will be able to sign in and use Eventalogy again.',
      confirmLabel: isActive ? 'Disable user' : 'Enable user',
      destructive: isActive,
    );
    if (confirmed) await _toggleActive(uid, isActive);
  }

  String _roleLabel(String role) {
    switch (role.toLowerCase()) {
      case 'admin':
        return 'Admin';
      case 'vendor':
        return 'Vendor';
      default:
        return 'Customer';
    }
  }

  Color _roleColor(String role) {
    switch (role.toLowerCase()) {
      case 'admin':
        return AppColors.warning;
      case 'vendor':
        return AppColors.success;
      default:
        return AppColors.info;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        AdminFilterBar(
          search: adminSearchField(
            hintText: 'Search by name, email or user ID',
            onChanged: (v) =>
                setState(() => _searchQuery = v.trim().toLowerCase()),
          ),
          controls: [
            adminDropdown<String>(
              value: _roleFilter,
              items: const [
                DropdownMenuItem(value: 'all', child: Text('All roles')),
                DropdownMenuItem(value: 'admin', child: Text('Admins')),
                DropdownMenuItem(value: 'vendor', child: Text('Vendors')),
                DropdownMenuItem(value: 'user', child: Text('Customers')),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _roleFilter = v);
              },
            ),
          ],
        ),
        Expanded(
          child: StreamBuilder<QuerySnapshot>(
            stream: FirestoreConfig.instance
                .collection(Collections.users)
                .limit(100)
                .snapshots(),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                );
              }
              if (snapshot.hasError) {
                return const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      "Couldn't load users. Check your connection and try again.",
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
                );
              }
              final docs = snapshot.data?.docs ?? [];
              final filtered = docs.where((doc) {
                final data = doc.data() as Map<String, dynamic>? ?? {};
                final role = (data['role'] as String? ?? 'user').toLowerCase();
                if (_roleFilter != 'all' && role != _roleFilter) return false;
                if (_searchQuery.isEmpty) return true;
                final name = (data['name'] as String? ?? '').toLowerCase();
                final email = (data['email'] as String? ?? '').toLowerCase();
                return doc.id.toLowerCase().contains(_searchQuery) ||
                    name.contains(_searchQuery) ||
                    email.contains(_searchQuery);
              }).toList();

              if (filtered.isEmpty) {
                return const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'No users match these filters.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
                );
              }

              return ListView.builder(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                itemCount: filtered.length,
                itemBuilder: (context, index) {
                  final doc = filtered[index];
                  final data = doc.data() as Map<String, dynamic>? ?? {};
                  final name = data['name'] as String? ?? 'Unnamed user';
                  final email = data['email'] as String? ?? 'No email on file';
                  final role = (data['role'] as String? ?? 'user')
                      .toLowerCase();
                  final isActive = data['isActive'] as bool? ?? true;

                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.fromLTRB(16, 14, 8, 14),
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
                            role == 'admin'
                                ? Icons.admin_panel_settings_outlined
                                : role == 'vendor'
                                ? Icons.storefront_outlined
                                : Icons.person_outline_rounded,
                            color: _roleColor(role),
                            size: 19,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                name,
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 15,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                email,
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 13,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  AdminStatusPill(
                                    label: _roleLabel(role),
                                    color: _roleColor(role),
                                  ),
                                  AdminStatusPill(
                                    label: isActive ? 'Active' : 'Disabled',
                                    color: isActive
                                        ? AppColors.success
                                        : AppColors.textSecondary,
                                  ),
                                  Text(
                                    'ID ${adminShortRef(doc.id)}',
                                    style: const TextStyle(
                                      color: AppColors.textSecondary,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        PopupMenuButton<String>(
                          tooltip: 'User actions',
                          color: AppColors.surface,
                          surfaceTintColor: Colors.transparent,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                            side: const BorderSide(
                              color: AppColors.glassBorder,
                            ),
                          ),
                          constraints: const BoxConstraints(minWidth: 210),
                          onSelected: (action) {
                            if (action.startsWith('role:')) {
                              final newRole = action.substring(5);
                              if (newRole == role) return;
                              _confirmRoleChange(
                                uid: doc.id,
                                name: name,
                                newRole: newRole,
                              );
                            } else if (action == 'toggle_active') {
                              _confirmToggleActive(
                                uid: doc.id,
                                name: name,
                                isActive: isActive,
                              );
                            }
                          },
                          itemBuilder: (menuCtx) => [
                            if (role != 'admin')
                              const PopupMenuItem(
                                value: 'role:admin',
                                height: 44,
                                child: AdminMenuItem(
                                  icon: Icons.admin_panel_settings_outlined,
                                  label: 'Make admin',
                                  color: AppColors.warning,
                                ),
                              ),
                            if (role != 'vendor')
                              const PopupMenuItem(
                                value: 'role:vendor',
                                height: 44,
                                child: AdminMenuItem(
                                  icon: Icons.storefront_outlined,
                                  label: 'Change to vendor',
                                  color: AppColors.success,
                                ),
                              ),
                            if (role != 'user')
                              const PopupMenuItem(
                                value: 'role:user',
                                height: 44,
                                child: AdminMenuItem(
                                  icon: Icons.person_outline_rounded,
                                  label: 'Change to customer',
                                ),
                              ),
                            PopupMenuItem(
                              value: 'toggle_active',
                              height: 44,
                              child: AdminMenuItem(
                                icon: isActive
                                    ? Icons.block_rounded
                                    : Icons.check_circle_outline_rounded,
                                label: isActive
                                    ? 'Disable account'
                                    : 'Enable account',
                                color: isActive
                                    ? AppColors.error
                                    : AppColors.success,
                              ),
                            ),
                          ],
                          child: const SizedBox(
                            width: 44,
                            height: 44,
                            child: Icon(
                              Icons.more_vert_rounded,
                              color: AppColors.textSecondary,
                              size: 20,
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              );
            },
          ),
        ),
      ],
    );
  }
}
