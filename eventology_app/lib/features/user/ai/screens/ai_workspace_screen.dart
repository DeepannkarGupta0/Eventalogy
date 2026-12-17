import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/production_artifact_model.dart';
import '../../../../models/spatial_floorplan_model.dart';
import '../../../../services/artifact_action_service.dart';
import '../../events/widgets/interactive_technical_floorplan_viewer.dart';
import '../models/agent_workflow_models.dart';
import '../services/agent_api_service.dart';
import '../widgets/agent_chat_panel.dart';
import '../widgets/agent_pipeline_tracker.dart';

/// Split-screen workspace pairing the live 14-agent orchestration results
/// directly beside the interactive AI Chat panel.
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
  static const Color _emerald = Color(0xFF10B981);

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
      await agentSessionController
          .loadExistingConversation(widget.conversationId!);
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

  @override
  void dispose() {
    _mobileTabCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        leading: IconButton(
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
        title: Row(
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: const BoxDecoration(
                color: AppColors.primary,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Text(
                'Event Planning Workspace',
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
        actions: [
          TextButton.icon(
            onPressed: () => context.go('/planner'),
            icon: const Icon(
              Icons.tune_rounded,
              size: 15,
              color: AppColors.textPrimary,
            ),
            label: const Text(
              '5-Step Planner',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          IconButton(
            onPressed: () => agentSessionController.resetSession(),
            tooltip: 'New Planning Session',
            icon: const Icon(
              Icons.refresh_rounded,
              color: AppColors.textSecondary,
              size: 19,
            ),
          ),
          const SizedBox(width: 8),
        ],
        bottom: PreferredSize(
          preferredSize: Size.fromHeight(isDesktop ? 1 : 49),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Divider(height: 1, color: AppColors.glassBorder),
              if (!isDesktop)
                TabBar(
                  controller: _mobileTabCtrl,
                  indicatorColor: AppColors.primary,
                  labelColor: AppColors.textPrimary,
                  unselectedLabelColor: AppColors.textSecondary,
                  tabs: const [
                    Tab(
                      icon: Icon(Icons.analytics_outlined, size: 17),
                      text: 'Event Plan',
                    ),
                    Tab(
                      icon: Icon(Icons.chat_bubble_outline_rounded, size: 17),
                      text: 'Assistant Chat',
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
      body: isDesktop
          ? Row(
              children: [
                Expanded(
                  flex: 6,
                  child: _buildResultsPane(isDesktop: true),
                ),
                Container(width: 1, color: AppColors.glassBorder),
                Expanded(
                  flex: 4,
                  child: _buildChatSidebar(),
                ),
              ],
            )
          : TabBarView(
              controller: _mobileTabCtrl,
              children: [
                _buildResultsPane(isDesktop: false),
                _buildChatSidebar(),
              ],
            ),
    );
  }

  Widget _buildChatSidebar() {
    return Container(
      color: AppColors.background,
      child: Column(
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
            ),
            child: const Row(
              children: [
                Icon(
                  Icons.forum_outlined,
                  color: AppColors.primary,
                  size: 16,
                ),
                SizedBox(width: 8),
                Text(
                  'Event Planning Assistant',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: AgentChatPanel(controller: agentSessionController),
          ),
        ],
      ),
    );
  }

  Widget _buildResultsPane({required bool isDesktop}) {
    return ListenableBuilder(
      listenable: agentSessionController,
      builder: (context, _) {
        final snapshot = agentSessionController.snapshot;
        return SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AgentPipelineTracker(controller: agentSessionController),
              const SizedBox(height: 16),
              if (!isDesktop)
                Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: () => _mobileTabCtrl.animateTo(1),
                      icon: const Icon(
                        Icons.chat_outlined,
                        size: 16,
                        color: AppColors.primary,
                      ),
                      label: const Text(
                        'Open Assistant Chat',
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: AppColors.glassBorder),
                        backgroundColor: AppColors.surface,
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                    ),
                  ),
                ),
              if (snapshot == null)
                _buildAwaitingResultsCard()
              else ...[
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
                  _buildEngineeringArtifactsCard(snapshot),
                  const SizedBox(height: 16),
                ],
                if (snapshot.createdBookingIds.isNotEmpty ||
                    snapshot.eventId != null)
                  _buildCreatedRecordsCard(snapshot),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildAwaitingResultsCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        children: [
          Icon(
            agentSessionController.isStreaming
                ? Icons.pending_actions_rounded
                : Icons.architecture_outlined,
            size: 32,
            color: AppColors.primary,
          ),
          const SizedBox(height: 12),
          Text(
            agentSessionController.isStreaming
                ? 'Preparing your venues, vendors, and budget plan...'
                : 'Complete the 5-Step Planner or send a message in the Assistant Chat.',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'As your event brief, venue matches, vendor quotes, budget, safety checks, and logistics complete, your event plan will populate here live.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRequirementsCard(AgentStateSnapshot s) {
    final req = s.eventRequirements;
    final locationLabel =
        (req['fullLocation'] ?? req['location'] ?? 'Pending').toString();
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'CAPTURED EVENT SPECIFICATIONS',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              letterSpacing: 1.4,
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _specChip(
                Icons.celebration_outlined,
                'Type',
                req['eventType']?.toString() ?? 'Pending',
              ),
              _specChip(
                Icons.location_on_outlined,
                'Location',
                locationLabel,
              ),
              _specChip(
                Icons.groups_outlined,
                'Guests',
                req['guestCount']?.toString() ?? 'Pending',
              ),
              _specChip(
                Icons.calendar_today_outlined,
                'Date',
                req['dateStr']?.toString() ?? 'Pending',
              ),
              _specChip(
                Icons.currency_rupee_rounded,
                'Budget',
                req['budgetStr']?.toString() ?? 'Flexible',
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _specChip(IconData icon, String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: AppColors.textSecondary),
          const SizedBox(width: 6),
          Text(
            '$label: ',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
            ),
          ),
          Text(
            value,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEventPlanCard(Map<String, dynamic> plan) {
    final title = plan['title']?.toString() ?? 'Custom Production Plan';
    final summary = plan['summary']?.toString() ?? '';
    final services =
        (plan['requiredServices'] as List?)?.map((e) => e.toString()).toList() ??
            [];

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'GENERATED PRODUCTION PLAN',
            style: TextStyle(
              color: AppColors.primary,
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              letterSpacing: 1.4,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            title,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 17,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (summary.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              summary,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.5,
              ),
            ),
          ],
          if (services.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: services
                  .map(
                    (srv) => Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceLighter,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: Text(
                        srv,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                        ),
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
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'SPECIALIST SEARCH & AVAILABILITY',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 10.5,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 1.4,
                ),
              ),
              Text(
                '${s.availableVenueCount}/${s.candidateVenueCount} Venues · ${s.availableVendorCount}/${s.candidateVendorCount} Vendors',
                style: const TextStyle(
                  color: AppColors.success,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          if (s.candidateVenues.isNotEmpty) ...[
            const SizedBox(height: 12),
            const Text(
              'Shortlisted Venues',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 6),
            ...s.candidateVenues.take(4).map(
                  (v) => ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(
                      Icons.apartment_outlined,
                      color: AppColors.primary,
                      size: 17,
                    ),
                    title: Text(
                      (v['name'] ?? v['venueName'] ?? 'Venue').toString(),
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                    subtitle: Text(
                      'Capacity: ${v['capacity'] ?? 'N/A'} · ${v['location'] ?? v['city'] ?? ''}',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.5,
                      ),
                    ),
                  ),
                ),
          ],
          if (s.candidateVendors.isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text(
              'Shortlisted Vendors',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 6),
            ...s.candidateVendors.take(5).map(
                  (v) => ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(
                      Icons.groups_outlined,
                      color: AppColors.textSecondary,
                      size: 17,
                    ),
                    title: Text(
                      (v['businessName'] ?? v['name'] ?? 'Vendor').toString(),
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                    subtitle: Text(
                      (v['category'] ?? v['serviceName'] ?? 'Production Vendor')
                          .toString(),
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.5,
                      ),
                    ),
                  ),
                ),
          ],
        ],
      ),
    );
  }

  Widget _buildBudgetCard(AgentBudgetBreakdown budget) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'ITEMIZED BUDGET & BOM',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 10.5,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 1.4,
                ),
              ),
              Text(
                '₹${budget.totalEstimatedCost.toStringAsFixed(0)}',
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ...budget.lineItems.map(
            (item) => Container(
              margin: const EdgeInsets.only(bottom: 6),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
              decoration: BoxDecoration(
                color: AppColors.surfaceLighter,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.item,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        Text(
                          item.category,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Text(
                    '₹${item.cost.toStringAsFixed(0)}',
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEngineeringArtifactsCard(AgentStateSnapshot s) {
    final parsedArtifacts = s.artifacts
        .map((raw) => ProductionArtifact.fromJson(Map<String, dynamic>.from(raw)))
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

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'PRODUCTION & DESIGN ARTIFACTS',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 10.5,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 1.4,
                ),
              ),
              Text(
                '${parsedArtifacts.length} Artifacts',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...parsedArtifacts.map(
            (artifact) => _buildArtifactPreviewCard(
              s: s,
              artifact: artifact,
              cadArtifact: cadArtifact,
              floorplanArtifact: floorplanArtifact,
            ),
          ),
          if (s.workflowId.isNotEmpty) ...[
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: () => context.push(
                '/procurement/${s.workflowId}',
                extra: {
                  'eventName':
                      s.eventPlan?['title']?.toString() ?? 'Event Procurement',
                },
              ),
              icon: const Icon(Icons.gavel_outlined, size: 15),
              label: const Text(
                'Open Vendor RFQ Procurement',
                style: TextStyle(fontWeight: FontWeight.w500),
              ),
              style: OutlinedButton.styleFrom(
                backgroundColor: AppColors.surfaceLighter,
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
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
        badge: 'Concept Visual',
        color: AppColors.primary,
        icon: Icons.image_outlined,
        kind: _ArtifactKind.conceptVisual,
      );
    }
    if (a.type == 'cad_export' || fmtLower == 'dxf' || fmtLower == 'drawio') {
      return const _ArtifactCategoryMeta(
        badge: 'DXF/Draw.io',
        color: Color(0xFF2DD4BF),
        icon: Icons.layers_rounded,
        kind: _ArtifactKind.cadDxfDrawio,
      );
    }
    if (idLower.startsWith('spatial-3d') ||
        (a.type == 'spatial_layout' &&
            (titleLower.contains('3d') || titleLower.contains('elevation')))) {
      return const _ArtifactCategoryMeta(
        badge: '3D Elevation',
        color: Color(0xFFA78BFA),
        icon: Icons.view_in_ar_rounded,
        kind: _ArtifactKind.elevation3d,
      );
    }
    if (a.type == 'spatial_layout' ||
        idLower.contains('spatial-layout') ||
        idLower.contains('floorplan')) {
      return const _ArtifactCategoryMeta(
        badge: 'Floorplan',
        color: Color(0xFF38BDF8),
        icon: Icons.map_outlined,
        kind: _ArtifactKind.floorplan,
      );
    }
    if (a.type == 'equipment_bom' || idLower.startsWith('bom-')) {
      return const _ArtifactCategoryMeta(
        badge: 'BOM/Budget PDF',
        color: Color(0xFF10B981),
        icon: Icons.receipt_long_rounded,
        kind: _ArtifactKind.bomBudget,
      );
    }
    if (a.type == 'schedule') {
      return const _ArtifactCategoryMeta(
        badge: 'Run of Show',
        color: Color(0xFFF59E0B),
        icon: Icons.schedule_rounded,
        kind: _ArtifactKind.schedule,
      );
    }
    return const _ArtifactCategoryMeta(
      badge: 'Engineering Spec',
      color: Color(0xFF818CF8),
      icon: Icons.description_outlined,
      kind: _ArtifactKind.document,
    );
  }

  Widget _buildArtifactPreviewCard({
    required AgentStateSnapshot s,
    required ProductionArtifact artifact,
    ProductionArtifact? cadArtifact,
    ProductionArtifact? floorplanArtifact,
  }) {
    final cat = _classifyArtifact(artifact);
    final wfId = s.workflowId.isNotEmpty
        ? s.workflowId
        : (artifact.metadata['workflowId']?.toString() ?? 'wf-preview');

    final statusColor = artifact.status == 'validated' ||
            artifact.status == 'verified' ||
            artifact.status == 'approved'
        ? _emerald
        : artifact.status == 'requires_review'
            ? const Color(0xFFF59E0B)
            : AppColors.textSecondary;

    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: cat.color.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: cat.color.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: cat.color.withValues(alpha: 0.45)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(cat.icon, size: 12, color: cat.color),
                    const SizedBox(width: 5),
                    Text(
                      cat.badge.toUpperCase(),
                      style: TextStyle(
                        color: cat.color,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.6,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(5),
                ),
                child: Text(
                  artifact.format.toUpperCase(),
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(5),
                ),
                child: Text(
                  artifact.status.toUpperCase(),
                  style: TextStyle(
                    color: statusColor,
                    fontSize: 9.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            artifact.title,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13.5,
              fontWeight: FontWeight.bold,
            ),
          ),
          if (artifact.summary.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              artifact.summary,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.5,
                height: 1.4,
              ),
            ),
          ],
          const SizedBox(height: 10),
          _buildInlineArtifactPreview(
            s: s,
            artifact: artifact,
            cat: cat,
            cadArtifact: cadArtifact,
          ),
          const SizedBox(height: 10),
          _buildArtifactActionBar(
            wfId: wfId,
            artifact: artifact,
            cat: cat,
            cadArtifact: cadArtifact,
            floorplanArtifact: floorplanArtifact,
          ),
        ],
      ),
    );
  }

  Widget _buildInlineArtifactPreview({
    required AgentStateSnapshot s,
    required ProductionArtifact artifact,
    required _ArtifactCategoryMeta cat,
    ProductionArtifact? cadArtifact,
  }) {
    switch (cat.kind) {
      case _ArtifactKind.conceptVisual:
        final imgBytes = _decodeImageBytes(artifact.imageBase64);
        final imgUrl = artifact.contentUrl;
        if (imgBytes != null) {
          return InkWell(
            onTap: () => _openConceptVisualDialog(artifact, bytes: imgBytes),
            borderRadius: BorderRadius.circular(10),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.memory(
                imgBytes,
                height: 165,
                width: double.infinity,
                fit: BoxFit.cover,
              ),
            ),
          );
        }
        if (imgUrl != null && imgUrl.isNotEmpty) {
          final resolved = ArtifactActionService.resolveUrl(imgUrl);
          return InkWell(
            onTap: () => _openConceptVisualDialog(artifact, imageUrl: resolved),
            borderRadius: BorderRadius.circular(10),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.network(
                resolved,
                height: 165,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (ctx, err, st) => _previewHintStrip(
                  icon: Icons.broken_image_outlined,
                  text: 'Concept visual URL ready: $resolved',
                ),
              ),
            ),
          );
        }
        return _previewHintStrip(
          icon: Icons.palette_outlined,
          text: 'Model: ${artifact.metadata['modelUsed'] ?? 'AI Studio'} · Prompt ready',
        );

      case _ArtifactKind.floorplan:
        final fp = TechnicalFloorplanModel.fromArtifact(artifact);
        return InkWell(
          onTap: () => _openFloorplanDialog(
            artifact: artifact,
            floorplan: fp,
            cadArtifact: cadArtifact,
          ),
          borderRadius: BorderRadius.circular(10),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFF0B132B),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: const Color(0xFF38BDF8).withValues(alpha: 0.35)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 10,
                  runSpacing: 6,
                  children: [
                    _miniMetric('Dimensions', '${fp.roomLengthM.toStringAsFixed(1)}m × ${fp.roomWidthM.toStringAsFixed(1)}m'),
                    _miniMetric('Area', '${fp.calculatedAreaM2.toStringAsFixed(0)} m²'),
                    _miniMetric('Exits', '${fp.exits.length} (${fp.substandardDoorsCount} flagged)'),
                    _miniMetric('Zones/Audio', '${fp.equipmentZones.length + fp.zones.length}'),
                    if (fp.obstacles.isNotEmpty)
                      _miniMetric('Columns', '${fp.obstacles.length}'),
                  ],
                ),
                const SizedBox(height: 8),
                const Row(
                  children: [
                    Icon(Icons.touch_app_rounded, size: 13, color: Color(0xFF38BDF8)),
                    SizedBox(width: 6),
                    Text(
                      'Tap to launch Interactive 2D CAD Floorplan Viewer',
                      style: TextStyle(
                        color: Color(0xFF38BDF8),
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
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
        final boxes = decoded?['boxes'] is List ? (decoded!['boxes'] as List).length : 0;
        final lines = decoded?['lines'] is List ? (decoded!['lines'] as List).length : 0;
        return Container(
          width: double.infinity,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: const Color(0xFF131126),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: const Color(0xFFA78BFA).withValues(alpha: 0.3)),
          ),
          child: Wrap(
            spacing: 12,
            runSpacing: 6,
            children: [
              if (decoded != null)
                _miniMetric(
                  'Envelope',
                  '${decoded['roomWidthM'] ?? '?'}m × ${decoded['roomDepthM'] ?? '?'}m × ${decoded['roomHeightM'] ?? '?'}m',
                ),
              if (elev != null) ...[
                _miniMetric('Stage Riser', '${elev['stageRiserHeightM'] ?? '?'}m'),
                _miniMetric('Truss Trim', '${elev['trussTrimHeightM'] ?? '?'}m'),
              ],
              _miniMetric('3D Primitives', '$boxes volumes · $lines vectors'),
            ],
          ),
        );

      case _ArtifactKind.bomBudget:
        final total = artifact.metadata['totalEstimatedCost'] ?? s.budgetBreakdown?.totalEstimatedCost;
        final within = artifact.metadata['withinBudget'];
        final items = _tryDecodeJsonList(artifact.content);
        return Container(
          width: double.infinity,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: const Color(0xFF0D1B18),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: _emerald.withValues(alpha: 0.3)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Total BOM: ₹${total ?? 'TBD'}',
                    style: const TextStyle(color: _emerald, fontSize: 12, fontWeight: FontWeight.bold),
                  ),
                  if (within != null)
                    Text(
                      within == true ? 'Within Budget' : 'Over Target Budget',
                      style: TextStyle(
                        color: within == true ? _emerald : const Color(0xFFF59E0B),
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                ],
              ),
              if (items != null && items.isNotEmpty) ...[
                const SizedBox(height: 6),
                ...items.take(3).map((item) {
                  final name = item['itemName'] ?? item['name'] ?? item['item'] ?? 'Line Item';
                  final cost = item['estimatedCost'] ?? item['totalCost'] ?? item['cost'] ?? 0;
                  return Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      '• $name — ₹$cost',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Colors.white70, fontSize: 11),
                    ),
                  );
                }),
              ],
            ],
          ),
        );

      case _ArtifactKind.cadDxfDrawio:
        final lenM = artifact.metadata['roomLengthM'];
        final widM = artifact.metadata['roomWidthM'];
        return _previewHintStrip(
          icon: Icons.architecture_rounded,
          text:
              '${artifact.metadata['cadFormat'] ?? 'AutoCAD DXF'}'
              '${lenM != null && widM != null ? ' · ${lenM}m × ${widM}m' : ''}'
              ' · ${artifact.content.split('\n').length} DXF lines',
        );

      case _ArtifactKind.schedule:
      case _ArtifactKind.document:
        final snippet = artifact.content
            .replaceAll(RegExp(r'[#*_`]+'), '')
            .replaceAll(RegExp(r'\s+'), ' ')
            .trim();
        return _previewHintStrip(
          icon: Icons.subject_rounded,
          text: snippet.isEmpty
              ? 'Structured engineering deliverable ready for preview or PDF export.'
              : snippet,
          maxLines: 2,
        );
    }
  }

  Widget _buildArtifactActionBar({
    required String wfId,
    required ProductionArtifact artifact,
    required _ArtifactCategoryMeta cat,
    ProductionArtifact? cadArtifact,
    ProductionArtifact? floorplanArtifact,
  }) {
    switch (cat.kind) {
      case _ArtifactKind.floorplan:
        final fp = TechnicalFloorplanModel.fromArtifact(artifact);
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              onPressed: () => _openFloorplanDialog(
                artifact: artifact,
                floorplan: fp,
                cadArtifact: cadArtifact,
              ),
              icon: const Icon(Icons.open_in_full_rounded, size: 14),
              label: const Text('Interactive Viewer', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF38BDF8),
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => ArtifactActionService.openInDrawio(
                context,
                floorplan: fp,
                artifact: artifact,
              ),
              icon: const Icon(Icons.open_in_new_rounded, size: 14),
              label: const Text('Draw.io', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.primary,
                side: BorderSide(color: AppColors.primary.withValues(alpha: 0.4)),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => ArtifactActionService.exportPdf(
                context,
                workflowId: wfId,
                artifact: artifact,
              ),
              icon: const Icon(Icons.picture_as_pdf_rounded, size: 14),
              label: const Text('PDF', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            if (artifact.content.isNotEmpty || (artifact.contentUrl?.isNotEmpty ?? false))
              OutlinedButton.icon(
                onPressed: () => ArtifactActionService.downloadArtifact(context, artifact),
                icon: const Icon(Icons.download_rounded, size: 14),
                label: const Text('Download', style: TextStyle(fontSize: 11.5)),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.textSecondary,
                  side: const BorderSide(color: AppColors.glassBorder),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                ),
              ),
          ],
        );

      case _ArtifactKind.elevation3d:
        final fp = TechnicalFloorplanModel.fromArtifact(artifact);
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              onPressed: () => _openFloorplanDialog(
                artifact: artifact,
                floorplan: fp,
                cadArtifact: cadArtifact,
              ),
              icon: const Icon(Icons.view_in_ar_rounded, size: 14),
              label: const Text('Preview Layout', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFA78BFA),
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => _openTextPreviewDialog(artifact),
              icon: const Icon(Icons.data_object_rounded, size: 14),
              label: const Text('Inspect JSON', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => ArtifactActionService.downloadArtifact(context, artifact),
              icon: const Icon(Icons.download_rounded, size: 14),
              label: const Text('Download', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textSecondary,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
          ],
        );

      case _ArtifactKind.conceptVisual:
        final bytes = _decodeImageBytes(artifact.imageBase64);
        final resolvedUrl = artifact.contentUrl != null && artifact.contentUrl!.isNotEmpty
            ? ArtifactActionService.resolveUrl(artifact.contentUrl!)
            : null;
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (bytes != null || resolvedUrl != null)
              ElevatedButton.icon(
                onPressed: () => _openConceptVisualDialog(
                  artifact,
                  bytes: bytes,
                  imageUrl: resolvedUrl,
                ),
                icon: const Icon(Icons.zoom_in_rounded, size: 14),
                label: const Text('Open Visual', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.black,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                ),
              ),
            OutlinedButton.icon(
              onPressed: () => ArtifactActionService.downloadArtifact(context, artifact),
              icon: const Icon(Icons.download_rounded, size: 14),
              label: const Text('Download', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
          ],
        );

      case _ArtifactKind.bomBudget:
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              onPressed: () => ArtifactActionService.exportPdf(
                context,
                workflowId: wfId,
                artifact: artifact,
              ),
              icon: const Icon(Icons.picture_as_pdf_rounded, size: 14),
              label: const Text('Open / Download PDF', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: _emerald,
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => _openTextPreviewDialog(artifact),
              icon: const Icon(Icons.table_chart_outlined, size: 14),
              label: const Text('Preview BOM', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
          ],
        );

      case _ArtifactKind.cadDxfDrawio:
        final fp = floorplanArtifact != null
            ? TechnicalFloorplanModel.fromArtifact(floorplanArtifact)
            : TechnicalFloorplanModel.fromArtifact(artifact);
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              onPressed: () => ArtifactActionService.exportDxf(
                context,
                cadArtifact: artifact,
                floorplan: fp,
              ),
              icon: const Icon(Icons.download_rounded, size: 14),
              label: const Text('Download DXF', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF2DD4BF),
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => ArtifactActionService.openInDrawio(
                context,
                floorplan: fp,
                artifact: floorplanArtifact ?? artifact,
              ),
              icon: const Icon(Icons.open_in_new_rounded, size: 14),
              label: const Text('Open in Draw.io', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.primary,
                side: BorderSide(color: AppColors.primary.withValues(alpha: 0.4)),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => _openTextPreviewDialog(artifact),
              icon: const Icon(Icons.code_rounded, size: 14),
              label: const Text('Inspect', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textSecondary,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
          ],
        );

      case _ArtifactKind.schedule:
      case _ArtifactKind.document:
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              onPressed: () => _openTextPreviewDialog(artifact),
              icon: const Icon(Icons.visibility_outlined, size: 14),
              label: const Text('Open Preview', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.surfaceLighter,
                foregroundColor: AppColors.textPrimary,
                elevation: 0,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => ArtifactActionService.exportPdf(
                context,
                workflowId: wfId,
                artifact: artifact,
              ),
              icon: const Icon(Icons.picture_as_pdf_rounded, size: 14),
              label: const Text('PDF', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.primary,
                side: BorderSide(color: AppColors.primary.withValues(alpha: 0.4)),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => ArtifactActionService.downloadArtifact(context, artifact),
              icon: const Icon(Icons.download_rounded, size: 14),
              label: const Text('Download', style: TextStyle(fontSize: 11.5)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textSecondary,
                side: const BorderSide(color: AppColors.glassBorder),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
            ),
          ],
        );
    }
  }

  void _openFloorplanDialog({
    required ProductionArtifact artifact,
    required TechnicalFloorplanModel floorplan,
    ProductionArtifact? cadArtifact,
  }) {
    final wfId = floorplan.workflowId;
    showDialog<void>(
      context: context,
      builder: (dialogCtx) => Dialog(
        backgroundColor: const Color(0xFF0B0E14),
        insetPadding: const EdgeInsets.all(20),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: SizedBox(
          width: MediaQuery.of(dialogCtx).size.width * 0.9,
          height: MediaQuery.of(dialogCtx).size.height * 0.85,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                child: Row(
                  children: [
                    const Icon(Icons.architecture_rounded, color: AppColors.primary, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        artifact.title,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 14),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: AppColors.textSecondary),
                      onPressed: () => Navigator.of(dialogCtx).pop(),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: AppColors.glassBorder),
              Expanded(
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
                  ),
                  onExportSvg: artifact.content.contains('<svg')
                      ? () => ArtifactActionService.downloadArtifact(context, artifact)
                      : null,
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
        backgroundColor: const Color(0xFF0E1119),
        insetPadding: const EdgeInsets.all(20),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 820, maxHeight: 680),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Row(
                  children: [
                    const Icon(Icons.auto_awesome_rounded, color: AppColors.primary, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        artifact.title,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: AppColors.textSecondary),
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
                              child: Image.network(imageUrl, fit: BoxFit.contain),
                            )
                          : const SizedBox.shrink()),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    if (imageUrl != null)
                      OutlinedButton.icon(
                        onPressed: () => ArtifactActionService.openOrDownloadUrl(
                          context,
                          imageUrl,
                          label: artifact.title,
                        ),
                        icon: const Icon(Icons.open_in_new_rounded, size: 15),
                        label: const Text('Open in Browser'),
                      ),
                    const SizedBox(width: 8),
                    ElevatedButton.icon(
                      onPressed: () => ArtifactActionService.downloadArtifact(context, artifact),
                      icon: const Icon(Icons.download_rounded, size: 15),
                      label: const Text('Download'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.black,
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
    showDialog<void>(
      context: context,
      builder: (dialogCtx) => Dialog(
        backgroundColor: const Color(0xFF0E1119),
        insetPadding: const EdgeInsets.all(20),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 780, maxHeight: 640),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Row(
                  children: [
                    const Icon(Icons.description_outlined, color: AppColors.primary, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        artifact.title,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: AppColors.textSecondary),
                      onPressed: () => Navigator.of(dialogCtx).pop(),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: AppColors.glassBorder),
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(16),
                  child: SelectableText(
                    artifact.content.isNotEmpty
                        ? artifact.content
                        : artifact.summary,
                    style: const TextStyle(
                      color: Colors.white70,
                      fontSize: 12.5,
                      height: 1.5,
                      fontFamily: 'monospace',
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    ElevatedButton.icon(
                      onPressed: () => ArtifactActionService.downloadArtifact(context, artifact),
                      icon: const Icon(Icons.download_rounded, size: 15),
                      label: const Text('Download'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.black,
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
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.22),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 14, color: AppColors.textSecondary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              maxLines: maxLines,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11,
                height: 1.35,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _miniMetric(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.05),
        borderRadius: BorderRadius.circular(6),
      ),
      child: RichText(
        text: TextSpan(
          children: [
            TextSpan(
              text: '$label: ',
              style: const TextStyle(color: AppColors.textSecondary, fontSize: 10.5),
            ),
            TextSpan(
              text: value,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 10.5,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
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
        return d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
    } catch (_) {}
    return null;
  }

  Widget _buildCreatedRecordsCard(AgentStateSnapshot s) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.success.withValues(alpha: 0.45)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(
                Icons.check_circle_outline_rounded,
                color: AppColors.success,
                size: 17,
              ),
              SizedBox(width: 8),
              Text(
                'EVENT & BOOKINGS COMMITTED',
                style: TextStyle(
                  color: AppColors.success,
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 1.2,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Bookings Created: ${s.createdBookingIds.length} · Enquiries: ${s.createdEnquiryIds.length}',
            style: const TextStyle(color: AppColors.textPrimary, fontSize: 12.5),
          ),
          if (s.eventId != null && s.eventId!.isNotEmpty) ...[
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: () => context.push('/my-events/${s.eventId}'),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
              ),
              child: const Text(
                'Open Event Production Studio',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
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
  final String badge;
  final Color color;
  final IconData icon;
  final _ArtifactKind kind;

  const _ArtifactCategoryMeta({
    required this.badge,
    required this.color,
    required this.icon,
    required this.kind,
  });
}
