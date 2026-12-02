import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import '../../core/database/collections.dart';
import '../../core/firebase/firestore_config.dart';

class AdminUsersTab extends StatefulWidget {
  const AdminUsersTab({super.key});

  @override
  State<AdminUsersTab> createState() => _AdminUsersTabState();
}

class _AdminUsersTabState extends State<AdminUsersTab> {
  String _searchQuery = '';
  String _roleFilter = 'all';

  Future<void> _updateUserRole(String uid, String newRole) async {
    try {
      await FirestoreConfig.instance
          .collection(Collections.users)
          .doc(uid)
          .set({
        'role': newRole,
        'updatedAt': FieldValue.serverTimestamp(),
      }, SetOptions(merge: true));

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Updated role to ${newRole.toUpperCase()}'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to update role: $e')),
        );
      }
    }
  }

  Future<void> _toggleActive(String uid, bool currentActive) async {
    try {
      await FirestoreConfig.instance
          .collection(Collections.users)
          .doc(uid)
          .set({
        'isActive': !currentActive,
        'updatedAt': FieldValue.serverTimestamp(),
      }, SetOptions(merge: true));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error updating status: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    style: const TextStyle(color: Colors.white, fontSize: 13),
                    decoration: InputDecoration(
                      hintText: 'Search users by name, email, or UID...',
                      hintStyle: TextStyle(color: Colors.white.withValues(alpha: 0.4)),
                      prefixIcon: const Icon(Icons.search, color: Colors.white54, size: 18),
                      filled: true,
                      fillColor: const Color(0xFF141824),
                      contentPadding: const EdgeInsets.symmetric(vertical: 10),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.1)),
                      ),
                    ),
                    onChanged: (v) => setState(() => _searchQuery = v.trim().toLowerCase()),
                  ),
                ),
                const SizedBox(width: 8),
                DropdownButton<String>(
                  value: _roleFilter,
                  dropdownColor: const Color(0xFF141824),
                  style: const TextStyle(color: Colors.white, fontSize: 12),
                  items: const [
                    DropdownMenuItem(value: 'all', child: Text('All Roles')),
                    DropdownMenuItem(value: 'admin', child: Text('Admin')),
                    DropdownMenuItem(value: 'vendor', child: Text('Vendor')),
                    DropdownMenuItem(value: 'user', child: Text('User')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _roleFilter = v);
                  },
                ),
              ],
            ),
          ),
          Expanded(
            child: StreamBuilder<QuerySnapshot>(
              stream: FirestoreConfig.instance
                  .collection(Collections.users)
                  .limit(100)
                  .snapshots(),
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (snapshot.hasError) {
                  return Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        'Error loading users: ${snapshot.error}',
                        style: const TextStyle(color: Colors.redAccent),
                        textAlign: TextAlign.center,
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
                    child: Text(
                      'No user documents found in Firestore.',
                      style: TextStyle(color: Colors.white54),
                    ),
                  );
                }

                return ListView.builder(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  itemCount: filtered.length,
                  itemBuilder: (context, index) {
                    final doc = filtered[index];
                    final data = doc.data() as Map<String, dynamic>? ?? {};
                    final name = data['name'] as String? ?? 'Unnamed User';
                    final email = data['email'] as String? ?? 'No email';
                    final role = data['role'] as String? ?? 'user';
                    final isActive = data['isActive'] as bool? ?? true;

                    return Card(
                      color: const Color(0xFF141824),
                      margin: const EdgeInsets.only(bottom: 10),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                        side: BorderSide(color: Colors.white.withValues(alpha: 0.08)),
                      ),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: role == 'admin'
                              ? Colors.amber.withValues(alpha: 0.2)
                              : role == 'vendor'
                                  ? Colors.green.withValues(alpha: 0.2)
                                  : Colors.blue.withValues(alpha: 0.2),
                          child: Icon(
                            role == 'admin'
                                ? Icons.admin_panel_settings
                                : role == 'vendor'
                                    ? Icons.storefront
                                    : Icons.person,
                            color: role == 'admin'
                                ? Colors.amber
                                : role == 'vendor'
                                    ? Colors.greenAccent
                                    : Colors.lightBlueAccent,
                            size: 20,
                          ),
                        ),
                        title: Text(
                          name,
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
                        ),
                        subtitle: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(email, style: const TextStyle(color: Colors.white70, fontSize: 12)),
                            Text(
                              'UID: ${doc.id} • Role: ${role.toUpperCase()} • ${isActive ? 'ACTIVE' : 'DISABLED'}',
                              style: TextStyle(color: Colors.white.withValues(alpha: 0.5), fontSize: 11),
                            ),
                          ],
                        ),
                        trailing: PopupMenuButton<String>(
                          icon: const Icon(Icons.more_vert, color: Colors.white70),
                          color: const Color(0xFF1B2030),
                          onSelected: (action) {
                            if (action.startsWith('role:')) {
                              _updateUserRole(doc.id, action.substring(5));
                            } else if (action == 'toggle_active') {
                              _toggleActive(doc.id, isActive);
                            }
                          },
                          itemBuilder: (context) => [
                            const PopupMenuItem(value: 'role:admin', child: Text('Set Role: Admin', style: TextStyle(color: Colors.amber))),
                            const PopupMenuItem(value: 'role:vendor', child: Text('Set Role: Vendor', style: TextStyle(color: Colors.greenAccent))),
                            const PopupMenuItem(value: 'role:user', child: Text('Set Role: User', style: TextStyle(color: Colors.white))),
                            PopupMenuItem(
                              value: 'toggle_active',
                              child: Text(
                                isActive ? 'Disable User' : 'Enable User',
                                style: TextStyle(color: isActive ? Colors.redAccent : Colors.greenAccent),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
