import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/design_plan_model.dart';
import '../../../../services/design_api_service.dart';
import '../widgets/design_canvas.dart';

/// Public read-only shared plan view. Can be opened without signing in.
/// Comments are allowed only when the share link was created with comment permission.
class SharedDesignPlanScreen extends StatefulWidget {
  final String token;
  final DesignApiService? apiService;

  const SharedDesignPlanScreen({
    super.key,
    required this.token,
    this.apiService,
  });

  @override
  State<SharedDesignPlanScreen> createState() => _SharedDesignPlanScreenState();
}

class _SharedDesignPlanScreenState extends State<SharedDesignPlanScreen> {
  late final DesignApiService _api;
  bool _loading = true;
  String? _error;
  String _permission = 'view';
  DesignPlanModel? _plan;
  Map<String, dynamic> _details = {};
  List<Map<String, dynamic>> _comments = [];
  final Set<String> _selectedIds = {};
  final TextEditingController _nameCtrl = TextEditingController();
  final TextEditingController _commentCtrl = TextEditingController();
  bool _posting = false;

  @override
  void initState() {
    super.initState();
    _api = widget.apiService ?? DesignApiService();
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _commentCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await _api.getSharedPlan(widget.token);
      final designJson = data['design'] is Map
          ? Map<String, dynamic>.from(data['design'] as Map)
          : null;
      if (!mounted) return;
      setState(() {
        _permission = data['permission']?.toString() ?? 'view';
        _plan = designJson == null
            ? null
            : DesignPlanModel.fromJson(designJson);
        _details = data['details'] is Map
            ? Map<String, dynamic>.from(data['details'] as Map)
            : {};
        _comments = data['comments'] is List
            ? (data['comments'] as List)
                  .whereType<Map>()
                  .map((e) => Map<String, dynamic>.from(e))
                  .toList()
            : [];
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

  Future<void> _postComment() async {
    final text = _commentCtrl.text.trim();
    if (_posting || text.length < 2) return;
    setState(() => _posting = true);
    try {
      final comment = await _api.addSharedComment(
        widget.token,
        authorName: _nameCtrl.text.trim().isEmpty
            ? 'Guest reviewer'
            : _nameCtrl.text.trim(),
        text: text,
      );
      if (!mounted) return;
      _commentCtrl.clear();
      setState(() {
        _posting = false;
        _comments = [..._comments, comment];
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _posting = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        elevation: 0,
        title: const Text(
          'Shared Space Plan (Read-only)',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => context.go('/home'),
            child: const Text('Open Eventalogy'),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.link_off_rounded,
                      size: 36,
                      color: AppColors.textSecondary,
                    ),
                    const SizedBox(height: 10),
                    Text(
                      _error!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton(
                      onPressed: _load,
                      child: const Text('Retry'),
                    ),
                  ],
                ),
              ),
            )
          : _plan == null
          ? const Center(child: Text('Shared plan is unavailable.'))
          : _buildBody(_plan!),
    );
  }

  Widget _buildBody(DesignPlanModel plan) {
    final critique = _details['critique'] is Map
        ? Map<String, dynamic>.from(_details['critique'] as Map)
        : <String, dynamic>{};
    final safety = _details['safety'] is Map
        ? Map<String, dynamic>.from(_details['safety'] as Map)
        : <String, dynamic>{};
    final runOfShow = _details['runOfShow'] is Map
        ? Map<String, dynamic>.from(_details['runOfShow'] as Map)
        : <String, dynamic>{};
    final segments = runOfShow['segments'] is List
        ? (runOfShow['segments'] as List).whereType<Map>().toList()
        : const <Map>[];
    final findings = safety['findings'] is List
        ? (safety['findings'] as List).whereType<Map>().toList()
        : const <Map>[];
    final score = critique['score'] ?? '-';
    final grade = critique['grade'] ?? '-';

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1100),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                plan.eventTitle ?? 'Untitled ${plan.eventTypeLabel} plan',
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '${plan.eventTypeLabel} · ${plan.layoutMode} · ${plan.guestCount} guests · seated capacity ${plan.seatedCapacity} · v${plan.version} r${plan.revision}',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.5,
                ),
              ),
              if (plan.disclaimer.isNotEmpty) ...[
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AppColors.warning.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: AppColors.warning.withValues(alpha: 0.3),
                    ),
                  ),
                  child: Text(
                    plan.disclaimer,
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 11.5,
                      height: 1.35,
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 12),
              LayoutBuilder(
                builder: (context, constraints) {
                  final wide = constraints.maxWidth >= 780;
                  final canvas = Container(
                    height: 480,
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: DesignCanvas(
                      plan: plan,
                      selectedIds: _selectedIds,
                      onSelectionChanged: (_) {},
                      onObjectsPreview: (_) {},
                      onObjectsCommit: (_, __) {},
                      enabled: false,
                    ),
                  );
                  final summary = _buildSummaryCard(
                    plan,
                    score,
                    grade,
                    findings,
                    segments,
                  );
                  if (!wide) {
                    return Column(
                      children: [canvas, const SizedBox(height: 12), summary],
                    );
                  }
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(flex: 3, child: canvas),
                      const SizedBox(width: 12),
                      Expanded(flex: 2, child: summary),
                    ],
                  );
                },
              ),
              const SizedBox(height: 14),
              _buildCommentsCard(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSummaryCard(
    DesignPlanModel plan,
    Object? score,
    Object? grade,
    List<Map> findings,
    List<Map> segments,
  ) {
    final formatter = NumberFormat('#,##,##0', 'en_IN');
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _pill('Preliminary score $score/100 · $grade', AppColors.info),
              _pill(
                plan.validation.passed
                    ? 'Geometry checks passed'
                    : 'Geometry needs review',
                plan.validation.passed ? AppColors.success : AppColors.warning,
              ),
              _pill('Read-only view', AppColors.textSecondary),
            ],
          ),
          const SizedBox(height: 10),
          const Text(
            'Equipment / BOM list',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          ...plan.bom.take(18).map((b) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      '${b.quantity.toStringAsFixed(b.quantity == b.quantity.roundToDouble() ? 0 : 1)} × ${b.label}',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 11.8,
                      ),
                    ),
                  ),
                  Text(
                    b.unitPricePaise == null
                        ? 'Unpriced'
                        : '₹${formatter.format((b.lineTotalPaise ?? 0) / 100)}',
                    style: TextStyle(
                      color: b.unitPricePaise == null
                          ? AppColors.warning
                          : AppColors.textSecondary,
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
            );
          }),
          if (plan.bom.length > 18)
            Text(
              '+ ${plan.bom.length - 18} more lines',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11,
              ),
            ),
          if (segments.isNotEmpty) ...[
            const SizedBox(height: 10),
            const Text(
              'Run-of-Show draft',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            ...segments.take(6).map((s) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 3),
                child: Text(
                  '${s['startMin']} → ${s['endMin']} min · ${s['label']}',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 11.5,
                  ),
                ),
              );
            }),
          ],
          if (findings.isNotEmpty) ...[
            const SizedBox(height: 10),
            const Text(
              'Safety screening notes',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            ...findings
                .take(4)
                .map(
                  (f) => Padding(
                    padding: const EdgeInsets.only(bottom: 3),
                    child: Text(
                      '• ${f['severity']}: ${f['message']}',
                      style: const TextStyle(
                        color: AppColors.warning,
                        fontSize: 11.3,
                        height: 1.3,
                      ),
                    ),
                  ),
                ),
          ],
        ],
      ),
    );
  }

  Widget _pill(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  Widget _buildCommentsCard() {
    final canComment = _permission == 'comment';
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Review comments',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Text(
                canComment ? 'Comments open' : 'View only',
                style: TextStyle(
                  color: canComment
                      ? AppColors.success
                      : AppColors.textSecondary,
                  fontSize: 11.5,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (_comments.isEmpty)
            const Text(
              'No comments yet.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
            )
          else
            ..._comments.map((c) {
              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      c['authorName']?.toString() ?? 'Reviewer',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 3),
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
            }),
          if (canComment) ...[
            const SizedBox(height: 8),
            TextField(
              key: const Key('shared_comment_name_input'),
              controller: _nameCtrl,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
              ),
              decoration: InputDecoration(
                labelText: 'Your name',
                labelStyle: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12,
                ),
                filled: true,
                fillColor: AppColors.surfaceLighter,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(9),
                  borderSide: const BorderSide(color: AppColors.glassBorder),
                ),
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    key: const Key('shared_comment_text_input'),
                    controller: _commentCtrl,
                    minLines: 1,
                    maxLines: 3,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 12.5,
                    ),
                    decoration: InputDecoration(
                      hintText: 'Leave a comment for the plan owner…',
                      hintStyle: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                      filled: true,
                      fillColor: AppColors.surfaceLighter,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(9),
                        borderSide: const BorderSide(
                          color: AppColors.glassBorder,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton.icon(
                  key: const Key('shared_comment_submit_button'),
                  onPressed: _posting ? null : _postComment,
                  icon: const Icon(Icons.send_rounded, size: 16),
                  label: Text(_posting ? 'Sending…' : 'Comment'),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
