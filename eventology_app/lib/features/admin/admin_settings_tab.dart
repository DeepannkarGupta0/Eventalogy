import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/settings_model.dart';
import '../../services/firestore/settings_repository.dart';
import 'admin_widgets.dart';

class AdminSettingsTab extends StatefulWidget {
  const AdminSettingsTab({super.key});

  @override
  State<AdminSettingsTab> createState() => _AdminSettingsTabState();
}

class _AdminSettingsTabState extends State<AdminSettingsTab> {
  int _reloadToken = 0;

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<List<SettingModel>>(
      key: ValueKey(_reloadToken),
      stream: SettingsRepository.stream(),
      builder: (context, snapshot) {
        if (snapshot.hasError) {
          return AdminErrorState(
            message:
                "Couldn't load settings. Check your connection and try again.",
            onRetry: () => setState(() => _reloadToken++),
          );
        }
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        final items = snapshot.data!;
        if (items.isEmpty) {
          return const AdminEmptyState(
            message: 'No platform settings found.',
            icon: Icons.tune_rounded,
          );
        }
        return ListView.builder(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
          itemCount: items.length,
          itemBuilder: (context, index) => _buildCard(items[index]),
        );
      },
    );
  }

  Widget _buildCard(SettingModel item) {
    final keyCount = item.value.length;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: ListTile(
        contentPadding: const EdgeInsets.fromLTRB(14, 6, 8, 6),
        title: Text(
          _humanize(item.settingId),
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 14.5,
            fontWeight: FontWeight.w600,
          ),
        ),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 2),
          child: Text(
            '$keyCount ${keyCount == 1 ? 'key' : 'keys'} · Updated ${DateFormat.yMMMd().add_Hm().format(item.updatedAt.toDate())}',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
            ),
          ),
        ),
        trailing: IconButton(
          tooltip: 'Edit ${_humanize(item.settingId)}',
          icon: const Icon(
            Icons.edit_outlined,
            color: AppColors.primary,
            size: 20,
          ),
          onPressed: () => _showDialog(item),
        ),
        onTap: () => _showDialog(item),
      ),
    );
  }

  void _showDialog(SettingModel item) {
    showDialog<void>(
      context: context,
      builder: (context) => _SettingsFormDialog(item: item),
    );
  }

  String _humanize(String value) {
    final cleaned = value.trim().replaceAll(RegExp(r'[_-]+'), ' ');
    if (cleaned.isEmpty) return 'Setting';
    return cleaned
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }
}

class _SettingsFormDialog extends StatefulWidget {
  final SettingModel item;
  const _SettingsFormDialog({required this.item});

  @override
  State<_SettingsFormDialog> createState() => _SettingsFormDialogState();
}

class _SettingsFormDialogState extends State<_SettingsFormDialog> {
  final _jsonCtrl = TextEditingController();
  late final String _originalText;
  String? _jsonError;
  String? _saveError;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _originalText = const JsonEncoder.withIndent('  ')
        .convert(widget.item.value);
    _jsonCtrl.text = _originalText;
  }

  @override
  void dispose() {
    _jsonCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final title = _humanize(widget.item.settingId);
    return AlertDialog(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      title: Text(
        'Edit $title',
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w600,
        ),
      ),
      content: SizedBox(
        width: 520,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Setting ID: ${widget.item.settingId}',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.5,
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Stored value (advanced JSON)',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Edit only if you know the expected keys. The value must be a JSON object.',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.5,
                  height: 1.35,
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: _jsonCtrl,
                enabled: !_saving,
                maxLines: 12,
                minLines: 6,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontFamily: 'monospace',
                  fontSize: 12.5,
                  height: 1.4,
                ),
                decoration: InputDecoration(
                  filled: true,
                  fillColor: AppColors.surfaceLighter,
                  border: const OutlineInputBorder(),
                  errorText: _jsonError,
                ),
                onChanged: (_) {
                  if (_jsonError != null || _saveError != null) {
                    setState(() {
                      _jsonError = null;
                      _saveError = null;
                    });
                  }
                },
              ),
              if (_saveError != null) ...[
                const SizedBox(height: 10),
                Text(
                  _saveError!,
                  style: const TextStyle(
                    color: AppColors.error,
                    fontSize: 12.5,
                    height: 1.35,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : _handleCancel,
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Saving...' : 'Save'),
        ),
      ],
    );
  }

  Future<void> _handleCancel() async {
    if (_jsonCtrl.text == _originalText) {
      Navigator.pop(context);
      return;
    }
    final discard = await showAdminConfirm(
      context,
      title: 'Discard changes?',
      message: 'Your edits to this setting will be lost.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      destructive: true,
    );
    if (discard && mounted) Navigator.pop(context);
  }

  Future<void> _save() async {
    if (_saving) return;
    dynamic decoded;
    try {
      decoded = jsonDecode(_jsonCtrl.text);
    } catch (_) {
      setState(
        () => _jsonError =
            'This is not valid JSON. Check the brackets, quotes and commas.',
      );
      return;
    }
    if (decoded is! Map<String, dynamic>) {
      setState(
        () => _jsonError =
            'The value must be a JSON object with keys and values.',
      );
      return;
    }
    setState(() {
      _saving = true;
      _jsonError = null;
      _saveError = null;
    });
    final updated = widget.item.copyWith(
      value: decoded,
      updatedAt: Timestamp.now(),
    );
    try {
      await SettingsRepository.update(updated);
      if (!mounted) return;
      final messenger = ScaffoldMessenger.of(context);
      Navigator.pop(context);
      messenger.showSnackBar(const SnackBar(content: Text('Setting saved.')));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _saveError =
            "Couldn't save this setting. Check your connection and try again.";
      });
    }
  }

  String _humanize(String value) {
    final cleaned = value.trim().replaceAll(RegExp(r'[_-]+'), ' ');
    if (cleaned.isEmpty) return 'Setting';
    return cleaned
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }
}
