import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../services/design_api_service.dart';

/// Owner dialog for read-only share links and review comments on a Space Plan.
/// Sharing/comments never modify plan geometry, BOM or safety status.
class DesignShareDialog extends StatefulWidget {
  final DesignApiService api;
  final String designId;
  final String planTitle;

  const DesignShareDialog({
    super.key,
    required this.api,
    required this.designId,
    required this.planTitle,
  });

  @override
  State<DesignShareDialog> createState() => _DesignShareDialogState();
}

class _DesignShareDialogState extends State<DesignShareDialog> {
  bool _loading = true;
  bool _busy = false;
  String? _error;
  String _permission = 'view';
  List<Map<String, dynamic>> _shares = const [];
  List<Map<String, dynamic>> _comments = const [];
  final TextEditingController _commentCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _commentCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.api.listShareLinks(widget.designId),
        widget.api.listComments(widget.designId),
      ]);
      if (!mounted) return;
      setState(() {
        _shares = results[0] as List<Map<String, dynamic>>;
        _comments = results[1] as List<Map<String, dynamic>>;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  String _shareUrl(String token) {
    final base = Uri.base;
    final origin = base.hasScheme ? '${base.scheme}://${base.authority}' : '';
    // The studio is hosted at /studio/index.html with hash-based routing.
    final path = base.path.startsWith('/studio')
        ? '/studio/index.html'
        : '/index.html';
    return '$origin$path#/?sharedPlan=${Uri.encodeQueryComponent(token)}';
  }

  Future<void> _copyLink(String token) async {
    final url = _shareUrl(token);
    try {
      await Clipboard.setData(ClipboardData(text: url));
    } catch (_) {
      // Clipboard may be unavailable in tests or restricted browser contexts;
      // the link stays listed below with a copy button.
    }
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('Share link copied.')));
  }

  Future<void> _createShare() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await widget.api.createShareLink(
        widget.designId,
        permission: _permission,
      );
      final share = res['share'] is Map
          ? Map<String, dynamic>.from(res['share'] as Map)
          : <String, dynamic>{};
      final token = share['token']?.toString() ?? '';
      if (!mounted) return;
      setState(() {
        _busy = false;
        _shares = [share, ..._shares];
      });
      if (token.isNotEmpty) {
        unawaited(_copyLink(token));
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _revoke(String token) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.api.revokeShareLink(widget.designId, token);
      if (!mounted) return;
      setState(() {
        _busy = false;
        _shares = _shares
            .where((s) => s['token']?.toString() != token)
            .toList();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _addComment() async {
    final text = _commentCtrl.text.trim();
    if (text.length < 2 || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final comment = await widget.api.addComment(widget.designId, text: text);
      if (!mounted) return;
      _commentCtrl.clear();
      setState(() {
        _busy = false;
        _comments = [..._comments, comment];
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      insetPadding: const EdgeInsets.all(20),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 620, maxHeight: 720),
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.share_outlined, color: AppColors.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Share & comments',
                          style: TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        Text(
                          widget.planTitle,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Close',
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(
                      Icons.close_rounded,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              const Text(
                'Shared links show a read-only view of this preliminary plan. Comments never change layout, prices or safety checks.',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11.8,
                  height: 1.35,
                ),
              ),
              const SizedBox(height: 12),
              if (_loading)
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(child: CircularProgressIndicator()),
                )
              else
                Expanded(
                  child: ListView(
                    children: [
                      if (_error != null) ...[
                        Text(
                          _error!,
                          style: const TextStyle(
                            color: AppColors.error,
                            fontSize: 12,
                          ),
                        ),
                        const SizedBox(height: 8),
                      ],
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.surfaceLighter,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: AppColors.glassBorder),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Create a share link',
                              style: TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                ChoiceChip(
                                  label: const Text('View only'),
                                  selected: _permission == 'view',
                                  onSelected: (_) =>
                                      setState(() => _permission = 'view'),
                                ),
                                ChoiceChip(
                                  label: const Text('Allow comments'),
                                  selected: _permission == 'comment',
                                  onSelected: (_) =>
                                      setState(() => _permission = 'comment'),
                                ),
                                ElevatedButton.icon(
                                  key: const Key('create_share_link_button'),
                                  onPressed: _busy ? null : _createShare,
                                  icon: const Icon(
                                    Icons.link_rounded,
                                    size: 16,
                                  ),
                                  label: const Text('Create link'),
                                ),
                              ],
                            ),
                            if (_shares.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              ..._shares.map(_buildShareRow),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          const Expanded(
                            child: Text(
                              'Review comments',
                              style: TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          Text(
                            '${_comments.length}',
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      if (_comments.isEmpty)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 12),
                          child: Text(
                            'No comments yet. Anyone with a comment-enabled link can leave a note here.',
                            style: TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12,
                            ),
                          ),
                        )
                      else
                        ..._comments.map(_buildCommentRow),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              key: const Key('design_comment_input'),
                              controller: _commentCtrl,
                              minLines: 1,
                              maxLines: 3,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 12.5,
                              ),
                              decoration: InputDecoration(
                                hintText: 'Add a review comment…',
                                hintStyle: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 12,
                                ),
                                filled: true,
                                fillColor: AppColors.surfaceLighter,
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(10),
                                  borderSide: const BorderSide(
                                    color: AppColors.glassBorder,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          IconButton.filled(
                            key: const Key('send_design_comment_button'),
                            onPressed: _busy ? null : _addComment,
                            icon: const Icon(Icons.send_rounded, size: 17),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildShareRow(Map<String, dynamic> share) {
    final token = share['token']?.toString() ?? '';
    final permission = share['permission']?.toString() ?? 'view';
    final created = DateTime.tryParse(share['createdAt']?.toString() ?? '')
        ?.toLocal();
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.background.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        children: [
          Icon(
            permission == 'comment'
                ? Icons.forum_outlined
                : Icons.visibility_outlined,
            size: 16,
            color: AppColors.info,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${permission == 'comment' ? 'View + comments' : 'View only'} · ${token.substring(0, token.length > 10 ? 10 : token.length)}…',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                if (created != null)
                  Text(
                    'Created ${DateFormat.yMMMd().add_Hm().format(created)}',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 10.5,
                    ),
                  ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Copy link',
            onPressed: () => _copyLink(token),
            icon: const Icon(
              Icons.copy_rounded,
              size: 16,
              color: AppColors.primary,
            ),
          ),
          IconButton(
            tooltip: 'Revoke link',
            onPressed: _busy ? null : () => _revoke(token),
            icon: const Icon(
              Icons.link_off_rounded,
              size: 17,
              color: AppColors.error,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCommentRow(Map<String, dynamic> c) {
    final created = DateTime.tryParse(c['createdAt']?.toString() ?? '')
        ?.toLocal();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  c['authorName']?.toString() ?? 'Reviewer',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              if (c['viaShare'] == true)
                const Padding(
                  padding: EdgeInsets.only(right: 6),
                  child: Text(
                    'shared link',
                    style: TextStyle(color: AppColors.info, fontSize: 10.5),
                  ),
                ),
              if (created != null)
                Text(
                  DateFormat.MMMd().add_Hm().format(created),
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 10.5,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            c['text']?.toString() ?? '',
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 12.2,
              height: 1.35,
            ),
          ),
        ],
      ),
    );
  }
}
