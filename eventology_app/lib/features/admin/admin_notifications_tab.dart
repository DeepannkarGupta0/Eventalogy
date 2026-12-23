import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/notifications_model.dart';
import '../../services/firestore/notifications_repository.dart';
import 'admin_widgets.dart';

const _notificationTypes = <String, String>{
  'system': 'System',
  'alert': 'Alert',
  'reminder': 'Reminder',
  'update': 'Update',
};

class AdminNotificationsTab extends StatefulWidget {
  const AdminNotificationsTab({super.key});

  @override
  State<AdminNotificationsTab> createState() => _AdminNotificationsTabState();
}

class _AdminNotificationsTabState extends State<AdminNotificationsTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';
  int _reloadToken = 0;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<NotificationModel>>(
            key: ValueKey(_reloadToken),
            stream: NotificationsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load notifications. Check your connection and try again.",
                  onRetry: () => setState(() => _reloadToken++),
                );
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }

              var items = snapshot.data!;
              final query = _searchQuery.trim().toLowerCase();
              if (query.isNotEmpty) {
                items = items
                    .where(
                      (i) =>
                          i.notificationId.toLowerCase().contains(query) ||
                          i.userId.toLowerCase().contains(query) ||
                          i.title.toLowerCase().contains(query) ||
                          i.message.toLowerCase().contains(query),
                    )
                    .toList();
              }
              if (_statusFilter != 'All') {
                final isRead = _statusFilter == 'Read';
                items = items.where((i) => i.read == isRead).toList();
              }
              if (items.isEmpty) {
                return const AdminEmptyState(
                  message: 'No notifications match this filter.',
                  icon: Icons.notifications_none_rounded,
                );
              }

              return ListView.builder(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                itemCount: items.length,
                itemBuilder: (context, index) => _buildCard(items[index]),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildFilters() {
    return AdminFilterBar(
      search: adminSearchField(
        hintText: 'Search by user, title or message',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _statusFilter,
          items: [
            'All',
            'Unread',
            'Read',
          ].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
          onChanged: (val) => setState(() => _statusFilter = val ?? 'All'),
        ),
        adminPrimaryAction(
          label: 'New notification',
          icon: Icons.add_rounded,
          onPressed: () => _showDialog(null),
        ),
      ],
    );
  }

  Widget _buildCard(NotificationModel item) {
    final typeLabel = _notificationTypes[item.type] ?? _humanize(item.type);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 4, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 1),
                  child: Icon(
                    item.read
                        ? Icons.mark_email_read_outlined
                        : Icons.mark_email_unread_outlined,
                    size: 18,
                    color: AppColors.info,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.title,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Wrap(
                        spacing: 8,
                        runSpacing: 4,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          AdminStatusPill(
                            label: item.read ? 'Read' : 'Unread',
                            color: item.read
                                ? AppColors.textSecondary
                                : AppColors.info,
                          ),
                          AdminStatusPill(
                            label: typeLabel,
                            color: AppColors.primaryLight,
                          ),
                          Text(
                            'User ${adminShortRef(item.userId)}',
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        item.message,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                          height: 1.35,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${DateFormat.yMMMd().add_Hm().format(item.createdAt.toDate())}'
                        '${item.eventId != null && item.eventId!.isNotEmpty ? ' · Event ${adminShortRef(item.eventId)}' : ''}',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                        ),
                      ),
                    ],
                  ),
                ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      tooltip: item.read ? 'Mark as unread' : 'Mark as read',
                      icon: Icon(
                        item.read
                            ? Icons.mark_email_unread_outlined
                            : Icons.mark_email_read_outlined,
                        color: AppColors.info,
                      ),
                      onPressed: () => _toggleReadStatus(item),
                    ),
                    IconButton(
                      tooltip: 'Delete notification',
                      icon: const Icon(
                        Icons.delete_outline_rounded,
                        color: AppColors.error,
                      ),
                      onPressed: () => _confirmDelete(item),
                    ),
                  ],
                ),
              ],
            ),
            Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                childrenPadding: const EdgeInsets.only(bottom: 4),
                visualDensity: VisualDensity.compact,
                title: const Text(
                  'Record IDs',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                children: [
                  _detailRow('Notification ID', item.notificationId),
                  _detailRow('User ID', item.userId),
                  _detailRow('Event ID', item.eventId ?? ''),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4, right: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
            ),
          ),
          Expanded(
            child: SelectableText(
              value.isEmpty ? 'Not set' : value,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _humanize(String value) {
    final cleaned = value.trim().replaceAll(RegExp(r'[_-]+'), ' ');
    if (cleaned.isEmpty) return 'Unknown';
    return cleaned
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }

  Future<void> _toggleReadStatus(NotificationModel item) async {
    try {
      await NotificationsRepository.update(item.copyWith(read: !item.read));
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(item.read ? 'Marked as unread.' : 'Marked as read.'),
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't update this notification. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  Future<void> _confirmDelete(NotificationModel item) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete notification?',
      message: 'This notification is removed for the user. Other records stay as they are.',
      confirmLabel: 'Delete notification',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await NotificationsRepository.delete(item.notificationId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Notification deleted.')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't delete this notification. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  void _showDialog(NotificationModel? item) {
    showDialog<void>(
      context: context,
      builder: (context) => _NotificationFormDialog(item: item),
    );
  }
}

class _NotificationFormDialog extends StatefulWidget {
  final NotificationModel? item;
  const _NotificationFormDialog({this.item});

  @override
  State<_NotificationFormDialog> createState() =>
      _NotificationFormDialogState();
}

class _NotificationFormDialogState extends State<_NotificationFormDialog> {
  final _formKey = GlobalKey<FormState>();
  final _userCtrl = TextEditingController();
  final _titleCtrl = TextEditingController();
  final _msgCtrl = TextEditingController();
  final _eventCtrl = TextEditingController();

  String _type = 'system';
  bool _isRead = false;
  bool _saving = false;
  String? _saveError;

  @override
  void initState() {
    super.initState();
    if (widget.item != null) {
      _userCtrl.text = widget.item!.userId;
      _titleCtrl.text = widget.item!.title;
      _msgCtrl.text = widget.item!.message;
      _eventCtrl.text = widget.item!.eventId ?? '';
      _type = widget.item!.type.isEmpty ? 'system' : widget.item!.type;
      _isRead = widget.item!.read;
    }
  }

  @override
  void dispose() {
    _userCtrl.dispose();
    _titleCtrl.dispose();
    _msgCtrl.dispose();
    _eventCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      title: Text(
        widget.item == null ? 'New notification' : 'Edit notification',
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w600,
        ),
      ),
      content: SizedBox(
        width: 480,
        child: SingleChildScrollView(
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextFormField(
                  controller: _userCtrl,
                  enabled: !_saving,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: const InputDecoration(labelText: 'User ID'),
                  validator: (v) =>
                      (v == null || v.trim().isEmpty) ? 'Required' : null,
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: _type,
                  dropdownColor: AppColors.surfaceLighter,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: const InputDecoration(labelText: 'Type'),
                  items: _notificationTypes.keys
                      .map(
                        (e) => DropdownMenuItem(
                          value: e,
                          child: Text(_notificationTypes[e] ?? e),
                        ),
                      )
                      .toList(),
                  onChanged: _saving
                      ? null
                      : (v) => setState(() => _type = v ?? 'system'),
                ),
                const SizedBox(height: 8),
                TextFormField(
                  controller: _titleCtrl,
                  enabled: !_saving,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: const InputDecoration(labelText: 'Title'),
                  validator: (v) =>
                      (v == null || v.trim().isEmpty) ? 'Required' : null,
                ),
                const SizedBox(height: 8),
                TextFormField(
                  controller: _msgCtrl,
                  enabled: !_saving,
                  maxLines: 3,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: const InputDecoration(labelText: 'Message'),
                  validator: (v) =>
                      (v == null || v.trim().isEmpty) ? 'Required' : null,
                ),
                const SizedBox(height: 8),
                TextFormField(
                  controller: _eventCtrl,
                  enabled: !_saving,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: const InputDecoration(
                    labelText: 'Event ID (optional)',
                  ),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text(
                    'Mark as read',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13.5,
                    ),
                  ),
                  value: _isRead,
                  onChanged: _saving
                      ? null
                      : (v) => setState(() => _isRead = v),
                ),
                if (_saveError != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    _saveError!,
                    style: const TextStyle(
                      color: AppColors.error,
                      fontSize: 12.5,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Saving...' : 'Save'),
        ),
      ],
    );
  }

  Future<void> _save() async {
    if (_saving || !_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _saveError = null;
    });

    final item = NotificationModel(
      notificationId: widget.item?.notificationId ?? '',
      userId: _userCtrl.text.trim(),
      type: _type,
      title: _titleCtrl.text.trim(),
      message: _msgCtrl.text.trim(),
      eventId: _eventCtrl.text.trim().isEmpty ? null : _eventCtrl.text.trim(),
      read: _isRead,
      createdAt: widget.item?.createdAt ?? Timestamp.now(),
    );

    try {
      if (widget.item == null) {
        await NotificationsRepository.create(item);
      } else {
        await NotificationsRepository.update(item);
      }
      if (!mounted) return;
      final messenger = ScaffoldMessenger.of(context);
      Navigator.pop(context);
      messenger.showSnackBar(
        const SnackBar(content: Text('Notification saved.')),
      );
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _saveError = "Couldn't save this notification. Check your connection and try again.";
      });
    }
  }
}
