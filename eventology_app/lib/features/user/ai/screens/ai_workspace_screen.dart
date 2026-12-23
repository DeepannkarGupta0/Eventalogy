import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/image_url.dart';
import '../../../../models/production_artifact_model.dart';
import '../../../../models/spatial_floorplan_model.dart';
import '../../../../services/artifact_action_service.dart';
import '../../../../services/auth_state_notifier.dart';
import '../../events/widgets/interactive_technical_floorplan_viewer.dart';
import '../models/agent_workflow_models.dart';
import '../services/agent_api_service.dart';
import '../widgets/agent_chat_panel.dart';
import '../widgets/agent_pipeline_tracker.dart';

/// Split workspace pairing the live event plan results with the planning
/// assistant chat.
class AiWorkspaceScreen extends StatefulWidget {
  final String? initialMessage;
  final String? conversationId;
  final String? eventId;
  final Map<String, dynamic>? initialRequirements;
  final bool autoOpenChat;

  const AiWorkspaceScreen({
    super.key,
    this.initialMessage,
    this.conversationId,
    this.eventId,
    this.initialRequirements,
    this.autoOpenChat = false,
  });

  @override
  State<AiWorkspaceScreen> createState() => _AiWorkspaceScreenState();
}

class _AiWorkspaceScreenState extends State<AiWorkspaceScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _mobileTabCtrl;
  bool _initialized = false;
  bool _loadingConversation = false;

  @override
  void initState() {
    super.initState();
    _mobileTabCtrl = TabController(
      length: 2,
      vsync: this,
      initialIndex: widget.autoOpenChat ? 1 : 0,
    );

    WidgetsBinding.instance.addPostFrameCallback((_) => _bootstrapSession());
  }

  Future<void> _bootstrapSession() async {
    if (_initialized) return;
    _initialized = true;

    if (widget.conversationId != null && widget.conversationId!.isNotEmpty) {
      if (mounted) setState(() => _loadingConversation = true);
      try {
        await agentSessionController.loadExistingConversation(
          widget.conversationId!,
        );
      } finally {
        if (mounted) setState(() => _loadingConversation = false);
      }
      return;
    }

    if (widget.initialMessage != null &&
        widget.initialMessage!.trim().isNotEmpty) {
      if (widget.initialRequirements != null &&
          widget.initialRequirements!.isNotEmpty) {
        await agentSessionController.startFromFiveStepPlanner(
          summaryPrompt: widget.initialMessage!,
          requirements: widget.initialRequirements!,
          eventId: widget.eventId,
        );
      } else {
        await agentSessionController.sendMessage(
          widget.initialMessage!,
          eventId: widget.eventId,
          forceNew: true,
        );
      }
    }
  }

  Future<void> _confirmReset() async {
    final controller = agentSessionController;
    if (controller.isStreaming) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Your plan is still being prepared. Try again when it finishes.',
          ),
        ),
      );
      return;
    }

    final hasWork =
        controller.snapshot != null || controller.messages.isNotEmpty;
    if (!hasWork) {
      controller.resetSession();
      return;
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        backgroundColor: AppColors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text(
          'Start a new plan?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        content: const Text(
          'This clears the plan and chat shown here. Your saved events, enquiries and bookings are not affected.',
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
              'Cancel',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(0, 44),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            child: const Text(
              'Start new plan',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );

    if (confirmed == true && mounted) {
      controller.resetSession();
    }
  }

  @override
  void dispose() {
    _mobileTabCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final isDesktop = media.size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          tooltip: 'Back',
          icon: const Icon(
            Icons.arrow_back_rounded,
            color: AppColors.textPrimary,
          ),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go('/home');
            }
          },
        ),
        title: const Text(
          'Event planning workspace',
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 15.5,
            fontWeight: FontWeight.w600,
          ),
        ),
        actions: [
          if (isDesktop) ...[
            TextButton.icon(
              onPressed: () => context.go('/design-studio'),
              icon: const Icon(
                Icons.architecture_rounded,
                size: 16,
                color: AppColors.primary,
              ),
              label: const Text(
                '2D Space Plan',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            const SizedBox(width: 4),
          ] else
            IconButton(
              tooltip: 'Open 2D Space Planner',
              onPressed: () => context.go('/design-studio'),
              icon: const Icon(
                Icons.architecture_rounded,
                size: 20,
                color: AppColors.primary,
              ),
            ),
          if (isDesktop)
            TextButton.icon(
              onPressed: () => context.go('/planner'),
              icon: const Icon(
                Icons.tune_rounded,
                size: 16,
                color: AppColors.textPrimary,
              ),
              label: const Text(
                'Event Planner',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                ),
              ),
            )
          else
            IconButton(
              tooltip: 'Open Event Planner',
              onPressed: () => context.go('/planner'),
              icon: const Icon(
                Icons.tune_rounded,
                size: 20,
                color: AppColors.textPrimary,
              ),
            ),
          IconButton(
            onPressed: _confirmReset,
            tooltip: 'Start a new plan',
            icon: const Icon(
              Icons.restart_alt_rounded,
              color: AppColors.textSecondary,
              size: 21,
            ),
          ),
          const SizedBox(width: 4),
        ],
        bottom: PreferredSize(
          preferredSize: Size.fromHeight(isDesktop ? 1 : 53),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Divider(height: 1, color: AppColors.glassBorder),
              if (!isDesktop)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 6, 12, 6),
                  child: TabBar(
                    controller: _mobileTabCtrl,
                    dividerColor: Colors.transparent,
                    indicatorSize: TabBarIndicatorSize.tab,
                    indicator: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    labelColor: AppColors.textPrimary,
                    unselectedLabelColor: AppColors.textSecondary,
                    labelStyle: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                    unselectedLabelStyle: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    ),
                    tabs: const [
                      Tab(
                        height: 40,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.description_outlined, size: 16),
                            SizedBox(width: 7),
                            Text('Event plan'),
                          ],
                        ),
                      ),
                      Tab(
                        height: 40,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.chat_bubble_outline_rounded, size: 16),
                            SizedBox(width: 7),
                            Text('Assistant'),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
      body: isDesktop
          ? Row(
              children: [
                Expanded(flex: 7, child: _buildResultsPane(isDesktop: true)),
                Container(width: 1, color: AppColors.glassBorder),
                Expanded(flex: 5, child: _buildChatSidebar(isDesktop: true)),
              ],
            )
          : TabBarView(
              controller: _mobileTabCtrl,
              children: [
                _buildResultsPane(isDesktop: false),
                _buildChatSidebar(isDesktop: false),
              ],
            ),
    );
  }

  Widget _buildChatSidebar({required bool isDesktop}) {
    return Container(
      color: AppColors.background,
      child: Column(
        children: [
          Container(
            width: double.infinity,
            padding: EdgeInsets.symmetric(
              horizontal: isDesktop ? 20 : 16,
              vertical: 12,
            ),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
            ),
            child: const Row(
              children: [
                Icon(
                  Icons.chat_bubble_outline_rounded,
                  color: AppColors.primary,
                  size: 17,
                ),
                SizedBox(width: 9),
                Expanded(
                  child: Text(
                    'Planning assistant',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(child: AgentChatPanel(controller: agentSessionController)),
        ],
      ),
    );
  }

  Widget _buildResultsPane({required bool isDesktop}) {
    return ListenableBuilder(
      listenable: Listenable.merge([agentSessionController, authStateNotifier]),
      builder: (context, _) {
        final snapshot = agentSessionController.snapshot;
        return SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(
            isDesktop ? 28 : 16,
            isDesktop ? 24 : 16,
            isDesktop ? 28 : 16,
            40,
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 840),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AgentPipelineTracker(controller: agentSessionController),
                  const SizedBox(height: 20),
                  if (snapshot == null && _loadingConversation)
                    _buildLoadingPlanCard()
                  else if (snapshot == null)
                    _buildAwaitingResultsCard(isDesktop: isDesktop)
                  else ...[
                    if (snapshot.pendingQuestions.isNotEmpty) ...[
                      _buildPendingQuestionsCard(snapshot),
                      const SizedBox(height: 16),
                    ],
                    _buildRequirementsCard(snapshot),
                    const SizedBox(height: 16),
                    if (snapshot.eventPlan != null) ...[
                      _buildEventPlanCard(snapshot.eventPlan!),
                      const SizedBox(height: 16),
                    ],
                    if (snapshot.candidateVenues.isNotEmpty ||
                        snapshot.candidateVendors.isNotEmpty ||
                        snapshot.candidateVenueCount > 0 ||
                        snapshot.candidateVendorCount > 0) ...[
                      _buildShortlistCard(snapshot),
                      const SizedBox(height: 16),
                    ],
                    if (snapshot.budgetBreakdown != null) ...[
                      _buildBudgetCard(snapshot.budgetBreakdown!),
                      const SizedBox(height: 16),
                    ],
                    if (snapshot.artifacts.isNotEmpty ||
                        snapshot.technicalReviews.isNotEmpty) ...[
                      _buildArtifactsCard(snapshot),
                      const SizedBox(height: 16),
                    ],
                    if (snapshot.createdBookingIds.isNotEmpty ||
                        snapshot.createdEnquiryIds.isNotEmpty ||
                        snapshot.eventId != null)
                      _buildCreatedRecordsCard(snapshot),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildCardShell({
    required Widget child,
    EdgeInsetsGeometry padding = const EdgeInsets.all(20),
  }) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: child,
    );
  }

  Widget _buildLoadingPlanCard() {
    return _buildCardShell(
      padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 32),
      child: const Column(
        children: [
          SizedBox(
            width: 26,
            height: 26,
            child: CircularProgressIndicator(
              strokeWidth: 2.4,
              color: AppColors.primary,
            ),
          ),
          SizedBox(height: 16),
          Text(
            'Loading plan...',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          ),
          SizedBox(height: 6),
          Text(
            'Fetching the saved plan and latest progress.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13.5,
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAwaitingResultsCard({required bool isDesktop}) {
    final isAuthed = authStateNotifier.isAuthenticated;
    final isStreaming = agentSessionController.isStreaming;

    if (!isAuthed) {
      return _buildCardShell(
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 32),
        child: Column(
          children: [
            const Icon(
              Icons.chat_bubble_outline_rounded,
              size: 32,
              color: AppColors.primary,
            ),
            const SizedBox(height: 14),
            const Text(
              'Sign in to start planning',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Your event plan, budget and bookings are saved to your account.',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13.5,
                height: 1.45,
              ),
            ),
            const SizedBox(height: 18),
            ElevatedButton.icon(
              onPressed: () => context.push('/login'),
              icon: const Icon(Icons.login_rounded, size: 17),
              label: const Text(
                'Sign in',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
                minimumSize: const Size(0, 46),
                padding: const EdgeInsets.symmetric(horizontal: 22),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            ),
          ],
        ),
      );
    }

    if (isStreaming) {
      return _buildCardShell(
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 32),
        child: const Column(
          children: [
            SizedBox(
              width: 26,
              height: 26,
              child: CircularProgressIndicator(
                strokeWidth: 2.4,
                color: AppColors.primary,
              ),
            ),
            SizedBox(height: 16),
            Text(
              'Planning your event...',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            SizedBox(height: 6),
            Text(
              'Venues, vendors and your budget will appear here as soon as they are ready.',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13.5,
                height: 1.45,
              ),
            ),
          ],
        ),
      );
    }

    return _buildCardShell(
      padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 32),
      child: Column(
        children: [
          const Icon(
            Icons.event_note_outlined,
            size: 32,
            color: AppColors.textSecondary,
          ),
          const SizedBox(height: 14),
          const Text(
            'No plan yet',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'Start from the Event Planner or describe your event in the assistant chat to build a plan.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13.5,
              height: 1.45,
            ),
          ),
          const SizedBox(height: 18),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            alignment: WrapAlignment.center,
            children: [
              ElevatedButton.icon(
                onPressed: () => context.go('/planner'),
                icon: const Icon(Icons.tune_rounded, size: 17),
                label: const Text(
                  'Open Event Planner',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.black,
                  elevation: 0,
                  minimumSize: const Size(0, 46),
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              ),
              if (!isDesktop)
                OutlinedButton.icon(
                  onPressed: () => _mobileTabCtrl.animateTo(1),
                  icon: const Icon(Icons.chat_bubble_outline_rounded, size: 16),
                  label: const Text(
                    'Open assistant',
                    style: TextStyle(fontWeight: FontWeight.w500),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.textPrimary,
                    side: const BorderSide(color: AppColors.glassBorder),
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildPendingQuestionsCard(AgentStateSnapshot s) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(
                Icons.help_outline_rounded,
                size: 17,
                color: AppColors.primary,
              ),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'A few details are still needed',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ...s.pendingQuestions
              .take(3)
              .map(
                (q) => Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text(
                    '• $q',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 13.5,
                      height: 1.45,
                    ),
                  ),
                ),
              ),
          const SizedBox(height: 4),
          const Text(
            'Answer in the assistant chat to continue.',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
        ],
      ),
    );
  }

  Widget _buildRequirementsCard(AgentStateSnapshot s) {
    final req = s.eventRequirements;
    final locationParts = <String>[];
    for (final key in ['fullLocation', 'location', 'city']) {
      final value = req[key]?.toString().trim() ?? '';
      if (value.isNotEmpty && !locationParts.contains(value)) {
        locationParts.add(value);
      }
    }
    final guestsRaw = req['guestCount'];
    final guestsLabel = guestsRaw == null || guestsRaw.toString().trim().isEmpty
        ? 'Not set'
        : '$guestsRaw guests';
    final dateValue = (req['dateStr'] ?? req['date'] ?? req['eventDate'])
        ?.toString()
        .trim();
    final typeValue = req['eventType']?.toString().trim();

    return _buildCardShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Event details',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              _detailTile(
                Icons.celebration_outlined,
                'Type',
                typeValue == null || typeValue.isEmpty ? 'Not set' : typeValue,
              ),
              _detailTile(
                Icons.location_on_outlined,
                'Location',
                locationParts.isEmpty ? 'Not set' : locationParts.join(', '),
              ),
              _detailTile(Icons.groups_outlined, 'Guests', guestsLabel),
              _detailTile(
                Icons.calendar_today_outlined,
                'Date',
                dateValue == null || dateValue.isEmpty ? 'Not set' : dateValue,
              ),
              _detailTile(Icons.payments_outlined, 'Budget', _budgetLabel(req)),
            ],
          ),
        ],
      ),
    );
  }

  String _budgetLabel(Map<String, dynamic> req) {
    final budgetStr = req['budgetStr']?.toString().trim() ?? '';
    if (budgetStr.isNotEmpty) return budgetStr;
    final raw = req['budget'];
    if (raw is num) return _formatMoney(raw, 'INR');
    final parsed = num.tryParse(raw?.toString() ?? '');
    if (parsed != null) return _formatMoney(parsed, 'INR');
    return 'Flexible';
  }

  Widget _detailTile(IconData icon, String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 14, color: AppColors.textSecondary),
              const SizedBox(width: 6),
              Text(
                label,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
          const SizedBox(height: 5),
          Text(
            value,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13.5,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEventPlanCard(Map<String, dynamic> plan) {
    final rawTitle = plan['title']?.toString().trim() ?? '';
    final title = rawTitle.isEmpty ? 'Your event plan' : rawTitle;
    final summary = plan['summary']?.toString().trim() ?? '';
    final rawServices = plan['requiredServices'];
    final services = rawServices is List
        ? rawServices
              .map((e) => e.toString().trim())
              .where((e) => e.isNotEmpty)
              .toSet()
              .toList()
        : <String>[];

    return _buildCardShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Event plan',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            title,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 19,
              fontWeight: FontWeight.w700,
              letterSpacing: -0.3,
              height: 1.25,
            ),
          ),
          if (summary.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              summary,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13.5,
                height: 1.5,
              ),
            ),
          ],
          if (services.isNotEmpty) ...[
            const SizedBox(height: 16),
            const Text(
              'Services included',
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
              children: services
                  .map(
                    (srv) => Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 11,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceLighter,
                        borderRadius: BorderRadius.circular(9),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.check_rounded,
                            color: AppColors.primary,
                            size: 14,
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              srv,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                  .toList(),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildShortlistCard(AgentStateSnapshot s) {
    final venues = s.candidateVenues.take(4).toList();
    final vendors = s.candidateVendors.take(5).toList();
    final countParts = <String>[];
    if (s.candidateVenueCount > 0) {
      countParts.add(
        '${s.availableVenueCount} of ${s.candidateVenueCount} venues available',
      );
    }
    if (s.candidateVendorCount > 0) {
      countParts.add(
        '${s.availableVendorCount} of ${s.candidateVendorCount} vendors available',
      );
    }

    return _buildCardShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Venues & vendors',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (countParts.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              countParts.join(' · '),
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.4,
              ),
            ),
          ],
          if (venues.isNotEmpty) ...[
            const SizedBox(height: 16),
            const Text(
              'Venues',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 4),
            ..._buildListRows(
              venues.map((v) {
                final name = (v['name'] ?? v['venueName'] ?? 'Venue')
                    .toString()
                    .trim();
                final metaParts = <String>[];
                final capacity = v['capacity'];
                if (capacity != null && capacity.toString().trim().isNotEmpty) {
                  metaParts.add('Capacity: $capacity guests');
                }
                final loc = (v['location'] ?? v['city'] ?? '')
                    .toString()
                    .trim();
                if (loc.isNotEmpty) metaParts.add(loc);
                return _ListRowData(
                  icon: Icons.apartment_outlined,
                  title: name.isEmpty ? 'Venue' : name,
                  subtitle: metaParts.join(' · '),
                );
              }).toList(),
            ),
          ],
          if (vendors.isNotEmpty) ...[
            const SizedBox(height: 14),
            const Text(
              'Vendors',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 4),
            ..._buildListRows(
              vendors.map((v) {
                final name = (v['businessName'] ?? v['name'] ?? 'Vendor')
                    .toString()
                    .trim();
                final category = (v['category'] ?? v['serviceName'] ?? '')
                    .toString()
                    .trim();
                return _ListRowData(
                  icon: Icons.groups_outlined,
                  title: name.isEmpty ? 'Vendor' : name,
                  subtitle: category,
                );
              }).toList(),
            ),
          ],
          if (venues.isEmpty && vendors.isEmpty) ...[
            const SizedBox(height: 10),
            const Text(
              'Matches will appear here once they are confirmed. You can ask the assistant for an update any time.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.45,
              ),
            ),
          ],
        ],
      ),
    );
  }

  List<Widget> _buildListRows(List<_ListRowData> rows) {
    final widgets = <Widget>[];
    for (var i = 0; i < rows.length; i++) {
      final row = rows[i];
      widgets.add(
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Icon(row.icon, size: 17, color: AppColors.textSecondary),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      row.title,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (row.subtitle.isNotEmpty) ...[
                      const SizedBox(height: 3),
                      Text(
                        row.subtitle,
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                          height: 1.35,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      );
      if (i != rows.length - 1) {
        widgets.add(const Divider(height: 1, color: AppColors.glassBorder));
      }
    }
    return widgets;
  }

  Widget _buildBudgetCard(AgentBudgetBreakdown budget) {
    final currency = budget.currency;
    return _buildCardShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Expanded(
                child: Text(
                  'Estimated budget',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Text(
                _formatMoney(budget.totalEstimatedCost, currency),
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.2,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (budget.lineItems.isEmpty)
            const Text(
              'No line items have been estimated yet.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.45,
              ),
            )
          else
            ...budget.lineItems.map(
              (item) => Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.item,
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w500,
                              height: 1.35,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            _lineItemMeta(item),
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Text(
                      _formatMoney(item.cost, currency),
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          if (budget.contingencyAmount != null &&
              budget.contingencyAmount! > 0) ...[
            const SizedBox(height: 4),
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Contingency',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 13,
                    ),
                  ),
                ),
                Text(
                  _formatMoney(budget.contingencyAmount!, currency),
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 8),
          const Text(
            'These are planning estimates. Final prices are confirmed by vendor quotes.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }

  String _lineItemMeta(AgentBudgetLineItem item) {
    final parts = <String>[];
    if (item.category.trim().isNotEmpty) parts.add(item.category.trim());
    if (item.quantity != null) {
      final unit = item.unit?.trim() ?? '';
      parts.add(unit.isEmpty ? '${item.quantity}' : '${item.quantity} $unit');
    }
    return parts.isEmpty ? 'Line item' : parts.join(' · ');
  }

  Widget _buildArtifactsCard(AgentStateSnapshot s) {
    final parsedArtifacts = s.artifacts
        .map(
          (raw) => ProductionArtifact.fromJson(Map<String, dynamic>.from(raw)),
        )
        .toList();

    ProductionArtifact? cadArtifact;
    ProductionArtifact? floorplanArtifact;
    for (final art in parsedArtifacts) {
      if (cadArtifact == null &&
          (art.type == 'cad_export' || art.format.toLowerCase() == 'dxf')) {
        cadArtifact = art;
      }
      if (floorplanArtifact == null &&
          art.type == 'spatial_layout' &&
          !art.artifactId.startsWith('spatial-3d')) {
        floorplanArtifact = art;
      }
    }

    final wfId = s.workflowId.isNotEmpty
        ? s.workflowId
        : (parsedArtifacts.isNotEmpty
              ? parsedArtifacts.first.metadata['workflowId']?.toString() ?? ''
              : '');

    return _buildCardShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Files & drawings',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              if (parsedArtifacts.isNotEmpty)
                Text(
                  '${parsedArtifacts.length} ${parsedArtifacts.length == 1 ? 'file' : 'files'}',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          if (parsedArtifacts.isEmpty)
            const Text(
              'A technical review is in progress. Check back shortly or ask the assistant for an update.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.45,
              ),
            )
          else
            ...parsedArtifacts.map(
              (artifact) => Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _buildArtifactCard(
                  s: s,
                  artifact: artifact,
                  cadArtifact: cadArtifact,
                  floorplanArtifact: floorplanArtifact,
                  wfId: wfId,
                ),
              ),
            ),
          if (wfId.isNotEmpty) ...[
            const SizedBox(height: 4),
            OutlinedButton.icon(
              onPressed: () => context.push(
                '/procurement/$wfId',
                extra: {
                  'eventName':
                      s.eventPlan?['title']?.toString() ?? 'Event procurement',
                },
              ),
              icon: const Icon(Icons.request_quote_outlined, size: 16),
              label: const Text(
                'Compare vendor quotes',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
              ),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                minimumSize: const Size(0, 44),
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 10,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  _ArtifactCategoryMeta _classifyArtifact(ProductionArtifact a) {
    final idLower = a.artifactId.toLowerCase();
    final titleLower = a.title.toLowerCase();
    final fmtLower = a.format.toLowerCase();

    if (a.type == 'concept_visual') {
      return const _ArtifactCategoryMeta(
        label: 'Concept visual',
        icon: Icons.image_outlined,
        kind: _ArtifactKind.conceptVisual,
      );
    }
    if (a.type == 'cad_export' || fmtLower == 'dxf' || fmtLower == 'drawio') {
      return const _ArtifactCategoryMeta(
        label: 'CAD drawing',
        icon: Icons.architecture_outlined,
        kind: _ArtifactKind.cadDxfDrawio,
      );
    }
    if (idLower.startsWith('spatial-3d') ||
        (a.type == 'spatial_layout' &&
            (titleLower.contains('3d') || titleLower.contains('elevation')))) {
      return const _ArtifactCategoryMeta(
        label: '3D layout',
        icon: Icons.view_in_ar_outlined,
        kind: _ArtifactKind.elevation3d,
      );
    }
    if (a.type == 'spatial_layout' ||
        idLower.contains('spatial-layout') ||
        idLower.contains('floorplan')) {
      return const _ArtifactCategoryMeta(
        label: 'Floorplan',
        icon: Icons.map_outlined,
        kind: _ArtifactKind.floorplan,
      );
    }
    if (a.type == 'equipment_bom' || idLower.startsWith('bom-')) {
      return const _ArtifactCategoryMeta(
        label: 'Equipment & budget list',
        icon: Icons.receipt_long_outlined,
        kind: _ArtifactKind.bomBudget,
      );
    }
    if (a.type == 'schedule') {
      return const _ArtifactCategoryMeta(
        label: 'Run of show',
        icon: Icons.schedule_outlined,
        kind: _ArtifactKind.schedule,
      );
    }
    return const _ArtifactCategoryMeta(
      label: 'Document',
      icon: Icons.description_outlined,
      kind: _ArtifactKind.document,
    );
  }

  _ArtifactStatusMeta _artifactStatus(ProductionArtifact artifact) {
    final status = artifact.status.toLowerCase();
    if (status == 'validated' || status == 'verified' || status == 'approved') {
      return const _ArtifactStatusMeta(
        label: 'Approved',
        icon: Icons.check_circle_outline_rounded,
        color: AppColors.success,
      );
    }
    if (status == 'requires_review' ||
        status == 'needs_review' ||
        artifact.requiresReview) {
      return const _ArtifactStatusMeta(
        label: 'Needs review',
        icon: Icons.info_outline_rounded,
        color: AppColors.warning,
      );
    }
    if (status == 'rejected' || status == 'failed') {
      return const _ArtifactStatusMeta(
        label: 'Needs changes',
        icon: Icons.error_outline_rounded,
        color: AppColors.error,
      );
    }
    return const _ArtifactStatusMeta(
      label: 'Draft',
      icon: Icons.edit_outlined,
      color: AppColors.textSecondary,
    );
  }

  Widget _buildArtifactCard({
    required AgentStateSnapshot s,
    required ProductionArtifact artifact,
    ProductionArtifact? cadArtifact,
    ProductionArtifact? floorplanArtifact,
    required String wfId,
  }) {
    final cat = _classifyArtifact(artifact);
    final status = _artifactStatus(artifact);
    final actions = _buildArtifactActions(
      artifact: artifact,
      cat: cat,
      cadArtifact: cadArtifact,
      floorplanArtifact: floorplanArtifact,
      wfId: wfId,
    );

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(cat.icon, size: 15, color: AppColors.textSecondary),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  '${cat.label} · ${artifact.format.toUpperCase()}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Icon(status.icon, size: 14, color: status.color),
              const SizedBox(width: 4),
              Text(
                status.label,
                style: TextStyle(
                  color: status.color,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            artifact.title.isNotEmpty ? artifact.title : cat.label,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
              height: 1.3,
            ),
          ),
          if (artifact.summary.isNotEmpty) ...[
            const SizedBox(height: 5),
            Text(
              artifact.summary,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.45,
              ),
            ),
          ],
          const SizedBox(height: 12),
          _buildArtifactPreview(
            s: s,
            artifact: artifact,
            cat: cat,
            cadArtifact: cadArtifact,
          ),
          if (actions.isNotEmpty) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Flexible(child: _primaryActionButton(actions.first)),
                if (actions.length > 1) ...[
                  const SizedBox(width: 8),
                  PopupMenuButton<int>(
                    tooltip: 'More actions',
                    color: AppColors.surface,
                    surfaceTintColor: Colors.transparent,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                      side: const BorderSide(color: AppColors.glassBorder),
                    ),
                    constraints: const BoxConstraints(minWidth: 210),
                    onSelected: (index) => actions[index].onPressed(),
                    itemBuilder: (menuCtx) => [
                      for (var i = 1; i < actions.length; i++)
                        PopupMenuItem<int>(
                          value: i,
                          height: 44,
                          child: Row(
                            children: [
                              Icon(
                                actions[i].icon,
                                size: 16,
                                color: AppColors.textSecondary,
                              ),
                              const SizedBox(width: 10),
                              Text(
                                actions[i].label,
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 13.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                    child: Container(
                      width: 42,
                      height: 42,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: const Icon(
                        Icons.more_horiz_rounded,
                        size: 20,
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _primaryActionButton(_ArtifactAction action) {
    return ElevatedButton.icon(
      onPressed: action.onPressed,
      icon: Icon(action.icon, size: 16),
      label: Text(
        action.label,
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
      ),
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.black,
        elevation: 0,
        minimumSize: const Size(0, 42),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    );
  }

  List<_ArtifactAction> _buildArtifactActions({
    required ProductionArtifact artifact,
    required _ArtifactCategoryMeta cat,
    ProductionArtifact? cadArtifact,
    ProductionArtifact? floorplanArtifact,
    required String wfId,
  }) {
    final hasFile =
        artifact.content.trim().isNotEmpty ||
        (artifact.contentUrl?.isNotEmpty ?? false);
    final downloadAction = _ArtifactAction(
      label: 'Download file',
      icon: Icons.download_rounded,
      onPressed: () =>
          ArtifactActionService.downloadArtifact(context, artifact),
    );

    switch (cat.kind) {
      case _ArtifactKind.floorplan:
        final fp = TechnicalFloorplanModel.fromArtifact(artifact);
        return [
          _ArtifactAction(
            label: 'Open floorplan',
            icon: Icons.map_outlined,
            onPressed: () => _openFloorplanDialog(
              artifact: artifact,
              floorplan: fp,
              cadArtifact: cadArtifact,
            ),
          ),
          _ArtifactAction(
            label: 'Edit in Draw.io',
            icon: Icons.open_in_new_rounded,
            onPressed: () => ArtifactActionService.openInDrawio(
              context,
              floorplan: fp,
              artifact: artifact,
            ),
          ),
          _ArtifactAction(
            label: 'Download PDF',
            icon: Icons.picture_as_pdf_outlined,
            onPressed: () => ArtifactActionService.exportPdf(
              context,
              workflowId: wfId,
              artifact: artifact,
              fallbackTitle: artifact.title,
              fallbackSummary: artifact.summary,
            ),
          ),
          _ArtifactAction(
            label: 'Download DXF',
            icon: Icons.architecture_outlined,
            onPressed: () => ArtifactActionService.exportDxf(
              context,
              cadArtifact: cadArtifact,
              floorplan: fp,
            ),
          ),
          if (hasFile) downloadAction,
        ];

      case _ArtifactKind.elevation3d:
        final fp = TechnicalFloorplanModel.fromArtifact(artifact);
        return [
          _ArtifactAction(
            label: 'Open 3D layout',
            icon: Icons.view_in_ar_outlined,
            onPressed: () => _openFloorplanDialog(
              artifact: artifact,
              floorplan: fp,
              cadArtifact: cadArtifact,
            ),
          ),
          if (hasFile) downloadAction,
        ];

      case _ArtifactKind.conceptVisual:
        final bytes = _decodeImageBytes(artifact.imageBase64);
        final resolvedUrl =
            artifact.contentUrl != null && artifact.contentUrl!.isNotEmpty
            ? ArtifactActionService.resolveUrl(artifact.contentUrl!)
            : null;
        return [
          if (bytes != null || resolvedUrl != null)
            _ArtifactAction(
              label: 'Open visual',
              icon: Icons.zoom_in_rounded,
              onPressed: () => _openConceptVisualDialog(
                artifact,
                bytes: bytes,
                imageUrl: resolvedUrl,
              ),
            ),
          downloadAction,
        ];

      case _ArtifactKind.bomBudget:
        return [
          _ArtifactAction(
            label: 'Download PDF',
            icon: Icons.picture_as_pdf_outlined,
            onPressed: () => ArtifactActionService.exportPdf(
              context,
              workflowId: wfId,
              artifact: artifact,
              fallbackTitle: artifact.title,
              fallbackSummary: artifact.summary,
            ),
          ),
          _ArtifactAction(
            label: 'View contents',
            icon: Icons.article_outlined,
            onPressed: () => _openTextPreviewDialog(artifact),
          ),
          if (hasFile) downloadAction,
        ];

      case _ArtifactKind.cadDxfDrawio:
        final fp = floorplanArtifact != null
            ? TechnicalFloorplanModel.fromArtifact(floorplanArtifact)
            : TechnicalFloorplanModel.fromArtifact(artifact);
        return [
          _ArtifactAction(
            label: 'Download DXF',
            icon: Icons.download_rounded,
            onPressed: () => ArtifactActionService.exportDxf(
              context,
              cadArtifact: artifact,
              floorplan: fp,
            ),
          ),
          _ArtifactAction(
            label: 'Edit in Draw.io',
            icon: Icons.open_in_new_rounded,
            onPressed: () => ArtifactActionService.openInDrawio(
              context,
              floorplan: fp,
              artifact: floorplanArtifact ?? artifact,
            ),
          ),
          _ArtifactAction(
            label: 'View file',
            icon: Icons.article_outlined,
            onPressed: () => _openTextPreviewDialog(artifact),
          ),
          if (hasFile) downloadAction,
        ];

      case _ArtifactKind.schedule:
      case _ArtifactKind.document:
        return [
          _ArtifactAction(
            label: cat.kind == _ArtifactKind.schedule
                ? 'Open run of show'
                : 'Open document',
            icon: Icons.visibility_outlined,
            onPressed: () => _openTextPreviewDialog(artifact),
          ),
          _ArtifactAction(
            label: 'Download PDF',
            icon: Icons.picture_as_pdf_outlined,
            onPressed: () => ArtifactActionService.exportPdf(
              context,
              workflowId: wfId,
              artifact: artifact,
              fallbackTitle: artifact.title,
              fallbackSummary: artifact.summary,
            ),
          ),
          if (hasFile) downloadAction,
        ];
    }
  }

  Widget _buildArtifactPreview({
    required AgentStateSnapshot s,
    required ProductionArtifact artifact,
    required _ArtifactCategoryMeta cat,
    ProductionArtifact? cadArtifact,
  }) {
    switch (cat.kind) {
      case _ArtifactKind.conceptVisual:
        final imgBytes = _decodeImageBytes(artifact.imageBase64);
        if (imgBytes != null) {
          return InkWell(
            onTap: () => _openConceptVisualDialog(artifact, bytes: imgBytes),
            borderRadius: BorderRadius.circular(12),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.memory(
                imgBytes,
                height: 175,
                width: double.infinity,
                fit: BoxFit.cover,
              ),
            ),
          );
        }
        final imgUrl = artifact.contentUrl;
        if (imgUrl != null && imgUrl.isNotEmpty) {
          final resolved = ArtifactActionService.resolveUrl(imgUrl);
          return InkWell(
            onTap: () => _openConceptVisualDialog(artifact, imageUrl: resolved),
            borderRadius: BorderRadius.circular(12),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.network(
                appImageUrl(resolved),
                height: 175,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (ctx, err, st) => _previewHintStrip(
                  icon: Icons.broken_image_outlined,
                  text: 'The concept image could not be loaded. Open the visual or download the file to try again.',
                ),
              ),
            ),
          );
        }
        return _previewHintStrip(
          icon: Icons.palette_outlined,
          text: 'The concept visual will appear here when it is ready.',
        );

      case _ArtifactKind.floorplan:
        final fp = TechnicalFloorplanModel.fromArtifact(artifact);
        return InkWell(
          onTap: () => _openFloorplanDialog(
            artifact: artifact,
            floorplan: fp,
            cadArtifact: cadArtifact,
          ),
          borderRadius: BorderRadius.circular(12),
          child: Container(
            width: double.infinity,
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
                    _miniMetric(
                      'Room size',
                      '${fp.roomLengthM.toStringAsFixed(1)}m × ${fp.roomWidthM.toStringAsFixed(1)}m',
                    ),
                    _miniMetric(
                      'Area',
                      '${fp.calculatedAreaM2.toStringAsFixed(0)} m²',
                    ),
                    _miniMetric(
                      'Exits',
                      '${fp.exits.length}${fp.substandardDoorsCount > 0 ? ' (${fp.substandardDoorsCount} to check)' : ''}',
                    ),
                    _miniMetric(
                      'Zones',
                      '${fp.equipmentZones.length + fp.zones.length}',
                    ),
                    if (fp.obstacles.isNotEmpty)
                      _miniMetric('Columns', '${fp.obstacles.length}'),
                  ],
                ),
                const SizedBox(height: 12),
                const Row(
                  children: [
                    Icon(
                      Icons.touch_app_outlined,
                      size: 14,
                      color: AppColors.textSecondary,
                    ),
                    SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        'Tap to open the floorplan viewer',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );

      case _ArtifactKind.elevation3d:
        final decoded = _tryDecodeJsonMap(artifact.content);
        final elev = decoded?['elevationSpec'] is Map
            ? Map<String, dynamic>.from(decoded!['elevationSpec'] as Map)
            : null;
        final boxes = decoded?['boxes'] is List
            ? (decoded!['boxes'] as List).length
            : 0;
        final lines = decoded?['lines'] is List
            ? (decoded!['lines'] as List).length
            : 0;
        if (decoded == null && elev == null) {
          return _previewHintStrip(
            icon: Icons.view_in_ar_outlined,
            text: '3D layout file is ready to open.',
          );
        }
        return Container(
          width: double.infinity,
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (decoded != null)
                _miniMetric(
                  'Room',
                  '${decoded['roomWidthM'] ?? '?'}m × ${decoded['roomDepthM'] ?? '?'}m × ${decoded['roomHeightM'] ?? '?'}m',
                ),
              if (elev != null) ...[
                _miniMetric(
                  'Stage riser',
                  '${elev['stageRiserHeightM'] ?? '?'}m',
                ),
                _miniMetric(
                  'Truss trim',
                  '${elev['trussTrimHeightM'] ?? '?'}m',
                ),
              ],
              _miniMetric('3D scene', '$boxes objects · $lines edges'),
            ],
          ),
        );

      case _ArtifactKind.bomBudget:
        final total =
            artifact.metadata['totalEstimatedCost'] ??
            s.budgetBreakdown?.totalEstimatedCost;
        final within = artifact.metadata['withinBudget'];
        final items = _tryDecodeJsonList(artifact.content);
        final currency = s.budgetBreakdown?.currency ?? 'INR';
        final totalText = total is num
            ? _formatMoney(total, currency)
            : total != null
            ? total.toString()
            : 'Not listed';
        return Container(
          width: double.infinity,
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
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Expanded(
                    child: Text(
                      'Estimated total',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    totalText,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
              if (within is bool) ...[
                const SizedBox(height: 6),
                Row(
                  children: [
                    Icon(
                      within
                          ? Icons.check_circle_outline_rounded
                          : Icons.info_outline_rounded,
                      size: 14,
                      color: within ? AppColors.success : AppColors.warning,
                    ),
                    const SizedBox(width: 5),
                    Text(
                      within ? 'Within target budget' : 'Above target budget',
                      style: TextStyle(
                        color: within ? AppColors.success : AppColors.warning,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ],
              if (items != null && items.isNotEmpty) ...[
                const SizedBox(height: 10),
                ...items.take(3).map((item) {
                  final name =
                      item['itemName'] ??
                      item['name'] ??
                      item['item'] ??
                      'Line item';
                  final rawCost =
                      item['estimatedCost'] ??
                      item['totalCost'] ??
                      item['cost'];
                  final parsedCost = rawCost is num
                      ? rawCost
                      : num.tryParse(rawCost?.toString() ?? '');
                  return Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Text(
                            name.toString(),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                            ),
                          ),
                        ),
                        if (parsedCost != null) ...[
                          const SizedBox(width: 8),
                          Text(
                            _formatMoney(parsedCost, currency),
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ],
                    ),
                  );
                }),
                if (items.length > 3)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      '+ ${items.length - 3} more line items',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                  ),
              ],
            ],
          ),
        );

      case _ArtifactKind.cadDxfDrawio:
        final lenM = artifact.metadata['roomLengthM'];
        final widM = artifact.metadata['roomWidthM'];
        final cadFormat =
            artifact.metadata['cadFormat']?.toString() ?? 'AutoCAD DXF';
        final lineCount = artifact.content.isEmpty
            ? 0
            : artifact.content.split('\n').length;
        return _previewHintStrip(
          icon: Icons.architecture_outlined,
          text:
              '$cadFormat${lenM != null && widM != null ? ' · ${lenM}m × ${widM}m' : ''}${lineCount > 0 ? ' · $lineCount drawing lines' : ''}',
        );

      case _ArtifactKind.schedule:
      case _ArtifactKind.document:
        final snippet = artifact.content
            .replaceAll(RegExp(r'[#*_`]+'), '')
            .replaceAll(RegExp(r'\s+'), ' ')
            .trim();
        return _previewHintStrip(
          icon: Icons.article_outlined,
          text: snippet.isEmpty ? 'This document is ready to open.' : snippet,
          maxLines: 3,
        );
    }
  }

  void _openFloorplanDialog({
    required ProductionArtifact artifact,
    required TechnicalFloorplanModel floorplan,
    ProductionArtifact? cadArtifact,
  }) {
    final wfId = floorplan.workflowId.isNotEmpty
        ? floorplan.workflowId
        : (artifact.metadata['workflowId']?.toString() ?? '');
    final media = MediaQuery.of(context).size;
    final dialogWidth = (media.width * 0.92).clamp(300.0, 1100.0).toDouble();
    final dialogHeight = (media.height * 0.86).clamp(360.0, 820.0).toDouble();

    showDialog<void>(
      context: context,
      builder: (dialogCtx) => Dialog(
        backgroundColor: AppColors.surface,
        insetPadding: const EdgeInsets.all(16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: SizedBox(
          width: dialogWidth,
          height: dialogHeight,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 6, 10),
                child: Row(
                  children: [
                    const Icon(
                      Icons.map_outlined,
                      color: AppColors.primary,
                      size: 18,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        artifact.title.isNotEmpty
                            ? artifact.title
                            : 'Floorplan',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                          fontSize: 15,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Close',
                      icon: const Icon(
                        Icons.close_rounded,
                        color: AppColors.textSecondary,
                      ),
                      onPressed: () => Navigator.of(dialogCtx).pop(),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: AppColors.glassBorder),
              Expanded(
                child: ClipRRect(
                  borderRadius: const BorderRadius.vertical(
                    bottom: Radius.circular(16),
                  ),
                  child: InteractiveTechnicalFloorplanViewer(
                    floorplan: floorplan,
                    onExportDxf: () => ArtifactActionService.exportDxf(
                      context,
                      cadArtifact: cadArtifact,
                      floorplan: floorplan,
                    ),
                    onExportDrawio: () => ArtifactActionService.openInDrawio(
                      context,
                      floorplan: floorplan,
                      artifact: artifact,
                    ),
                    onExportPdf: () => ArtifactActionService.exportPdf(
                      context,
                      workflowId: wfId,
                      artifact: artifact,
                      fallbackTitle: artifact.title,
                      fallbackSummary: artifact.summary,
                    ),
                    onExportSvg:
                        artifact.content.contains('<svg') ||
                            artifact.format.toLowerCase() == 'svg'
                        ? () => ArtifactActionService.downloadArtifact(
                            context,
                            artifact,
                          )
                        : null,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openConceptVisualDialog(
    ProductionArtifact artifact, {
    Uint8List? bytes,
    String? imageUrl,
  }) {
    showDialog<void>(
      context: context,
      builder: (dialogCtx) => Dialog(
        backgroundColor: AppColors.surface,
        insetPadding: const EdgeInsets.all(16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 820, maxHeight: 680),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 6, 10),
                child: Row(
                  children: [
                    const Icon(
                      Icons.image_outlined,
                      color: AppColors.primary,
                      size: 18,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        artifact.title.isNotEmpty
                            ? artifact.title
                            : 'Concept visual',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                          fontSize: 15,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Close',
                      icon: const Icon(
                        Icons.close_rounded,
                        color: AppColors.textSecondary,
                      ),
                      onPressed: () => Navigator.of(dialogCtx).pop(),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: AppColors.glassBorder),
              Flexible(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: bytes != null
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Image.memory(bytes, fit: BoxFit.contain),
                        )
                      : (imageUrl != null
                            ? ClipRRect(
                                borderRadius: BorderRadius.circular(12),
                                child: Image.network(
                                  appImageUrl(imageUrl),
                                  fit: BoxFit.contain,
                                ),
                              )
                            : const SizedBox.shrink()),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                child: Wrap(
                  alignment: WrapAlignment.end,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    if (imageUrl != null)
                      OutlinedButton.icon(
                        onPressed: () =>
                            ArtifactActionService.openOrDownloadUrl(
                              context,
                              imageUrl,
                              label: artifact.title,
                            ),
                        icon: const Icon(Icons.open_in_new_rounded, size: 16),
                        label: const Text('Open in browser'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppColors.textPrimary,
                          side: const BorderSide(color: AppColors.glassBorder),
                          minimumSize: const Size(0, 44),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ElevatedButton.icon(
                      onPressed: () => ArtifactActionService.downloadArtifact(
                        context,
                        artifact,
                      ),
                      icon: const Icon(Icons.download_rounded, size: 16),
                      label: const Text(
                        'Download',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.black,
                        elevation: 0,
                        minimumSize: const Size(0, 44),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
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

  void _openTextPreviewDialog(ProductionArtifact artifact) {
    final content = artifact.content.trim().isNotEmpty
        ? artifact.content
        : artifact.summary;
    showDialog<void>(
      context: context,
      builder: (dialogCtx) => Dialog(
        backgroundColor: AppColors.surface,
        insetPadding: const EdgeInsets.all(16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 780, maxHeight: 640),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 6, 10),
                child: Row(
                  children: [
                    const Icon(
                      Icons.description_outlined,
                      color: AppColors.primary,
                      size: 18,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        artifact.title.isNotEmpty ? artifact.title : 'Document',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                          fontSize: 15,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Close',
                      icon: const Icon(
                        Icons.close_rounded,
                        color: AppColors.textSecondary,
                      ),
                      onPressed: () => Navigator.of(dialogCtx).pop(),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: AppColors.glassBorder),
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(20),
                  child: SelectableText(
                    content.isNotEmpty
                        ? content
                        : 'There is no text in this document yet.',
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13.5,
                      height: 1.55,
                    ),
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                decoration: const BoxDecoration(
                  border: Border(top: BorderSide(color: AppColors.glassBorder)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    ElevatedButton.icon(
                      onPressed: () => ArtifactActionService.downloadArtifact(
                        context,
                        artifact,
                      ),
                      icon: const Icon(Icons.download_rounded, size: 16),
                      label: const Text(
                        'Download',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.black,
                        elevation: 0,
                        minimumSize: const Size(0, 44),
                        padding: const EdgeInsets.symmetric(horizontal: 18),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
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

  Widget _previewHintStrip({
    required IconData icon,
    required String text,
    int maxLines = 1,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 15, color: AppColors.textSecondary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              maxLines: maxLines,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _miniMetric(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(9),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.5,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Uint8List? _decodeImageBytes(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    try {
      final b64 = raw.contains(',') ? raw.split(',').last.trim() : raw.trim();
      return base64Decode(b64);
    } catch (_) {
      return null;
    }
  }

  Map<String, dynamic>? _tryDecodeJsonMap(String content) {
    final t = content.trim();
    if (!t.startsWith('{')) return null;
    try {
      final d = jsonDecode(t);
      if (d is Map) return Map<String, dynamic>.from(d);
    } catch (_) {}
    return null;
  }

  List<Map<String, dynamic>>? _tryDecodeJsonList(String content) {
    final t = content.trim();
    if (!t.startsWith('[')) return null;
    try {
      final d = jsonDecode(t);
      if (d is List) {
        return d
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    } catch (_) {}
    return null;
  }

  String _formatMoney(num amount, [String currency = 'INR']) {
    final code = currency.trim().toUpperCase();
    final rounded = amount.round();
    if (code.isEmpty || code == 'INR' || code == '₹' || code == 'RS') {
      return '₹${NumberFormat('#,##,###', 'en_IN').format(rounded)}';
    }
    return '${currency.trim()} ${NumberFormat('#,##,##0').format(rounded)}';
  }

  Widget _buildCreatedRecordsCard(AgentStateSnapshot s) {
    return _buildCardShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(
                Icons.check_circle_outline_rounded,
                color: AppColors.success,
                size: 18,
              ),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Bookings & enquiries',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            'Bookings created: ${s.createdBookingIds.length} · Enquiries sent: ${s.createdEnquiryIds.length}',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13.5,
              height: 1.45,
            ),
          ),
          const SizedBox(height: 14),
          if (s.eventId != null && s.eventId!.isNotEmpty)
            ElevatedButton.icon(
              onPressed: () => context.push('/my-events/${s.eventId}'),
              icon: const Icon(Icons.event_note_outlined, size: 17),
              label: const Text(
                'Open event',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
                minimumSize: const Size(0, 44),
                padding: const EdgeInsets.symmetric(horizontal: 18),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            )
          else
            OutlinedButton.icon(
              onPressed: () => context.go('/my-events'),
              icon: const Icon(Icons.event_note_outlined, size: 16),
              label: const Text(
                'View my events',
                style: TextStyle(fontWeight: FontWeight.w500),
              ),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                minimumSize: const Size(0, 44),
                padding: const EdgeInsets.symmetric(horizontal: 18),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

enum _ArtifactKind {
  floorplan,
  elevation3d,
  conceptVisual,
  bomBudget,
  cadDxfDrawio,
  schedule,
  document,
}

class _ArtifactCategoryMeta {
  final String label;
  final IconData icon;
  final _ArtifactKind kind;

  const _ArtifactCategoryMeta({
    required this.label,
    required this.icon,
    required this.kind,
  });
}

class _ArtifactStatusMeta {
  final String label;
  final IconData icon;
  final Color color;

  const _ArtifactStatusMeta({
    required this.label,
    required this.icon,
    required this.color,
  });
}

class _ArtifactAction {
  final String label;
  final IconData icon;
  final VoidCallback onPressed;

  const _ArtifactAction({
    required this.label,
    required this.icon,
    required this.onPressed,
  });
}

class _ListRowData {
  final IconData icon;
  final String title;
  final String subtitle;

  const _ListRowData({
    required this.icon,
    required this.title,
    required this.subtitle,
  });
}
