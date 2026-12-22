import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../models/agent_workflow_models.dart';
import '../services/agent_api_service.dart';

/// Progress view for a planning run, grouped into five plain-language steps
/// instead of exposing internal agent node names.
class AgentPipelineTracker extends StatelessWidget {
  final AgentSessionController controller;
  final bool compact;

  const AgentPipelineTracker({
    super.key,
    required this.controller,
    this.compact = false,
  });

  static const List<_PipelineStep> _steps = [
    _PipelineStep(
      label: 'Understanding your brief',
      nodes: [
        'orchestrator_agent',
        'event_intake_agent',
        'event_planning_agent',
      ],
    ),
    _PipelineStep(
      label: 'Finding venues & vendors',
      nodes: [
        'venue_agent',
        'vendor_agent',
        'service_agent',
        'availability_agent',
      ],
    ),
    _PipelineStep(
      label: 'Checking budget, safety & schedule',
      nodes: [
        'budget_agent',
        'engineering_verification_agent',
        'technical_review_agent',
      ],
    ),
    _PipelineStep(
      label: 'Waiting for your approval',
      nodes: ['approval_agent'],
    ),
    _PipelineStep(
      label: 'Booking & confirmation',
      nodes: ['logistics_agent', 'booking_agent', 'communication_agent'],
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final snapshot = controller.snapshot;
        final completedSet = {
          ...controller.executedNodes,
          ...(snapshot?.completedTasks ?? const <String>[]),
        };
        final activeNode =
            controller.activeNode ??
            (controller.isStreaming ? snapshot?.currentAgent : null);
        final isInterrupted = controller.isInterrupted;
        final workflowComplete = snapshot?.workflowStatus == 'completed';

        final progress = [
          for (final step in _steps)
            _stepProgress(
              step: step,
              completedSet: completedSet,
              activeNode: activeNode,
              isStreaming: controller.isStreaming,
              isInterrupted: isInterrupted,
              snapshot: snapshot,
              workflowComplete: workflowComplete,
            ),
        ];

        final completedSteps = progress.where((p) => p.done).length;
        final activeIndex = progress.indexWhere((p) => p.active);
        final currentIndex = activeIndex >= 0
            ? activeIndex
            : (completedSteps >= _steps.length
                      ? _steps.length - 1
                      : completedSteps)
                  .clamp(0, _steps.length - 1);

        final statusText = controller.isStreaming
            ? 'Step ${currentIndex + 1} of ${_steps.length} · ${_steps[currentIndex].label}'
            : isInterrupted
            ? 'Paused for your review · Step 4 of ${_steps.length}'
            : completedSteps >= _steps.length
            ? 'All ${_steps.length} steps complete'
            : completedSteps == 0
            ? 'Not started yet'
            : 'Step ${currentIndex + 1} of ${_steps.length} · ${_steps[currentIndex].label}';

        if (compact) {
          return _buildCompactBar(
            progress: progress,
            statusText: statusText,
            isStreaming: controller.isStreaming,
            isInterrupted: isInterrupted,
          );
        }

        return Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Planning progress',
                          style: TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          statusText,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 13,
                            height: 1.35,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (controller.isStreaming)
                    const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: AppColors.primary,
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 16),
              LayoutBuilder(
                builder: (context, constraints) {
                  if (constraints.maxWidth >= 680) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (var i = 0; i < _steps.length; i++)
                          Expanded(
                            child: _buildStepColumn(
                              label: _steps[i].label,
                              state: progress[i],
                              isLast: i == _steps.length - 1,
                            ),
                          ),
                      ],
                    );
                  }
                  return Column(
                    children: [
                      for (var i = 0; i < _steps.length; i++)
                        _buildStepRow(
                          label: _steps[i].label,
                          state: progress[i],
                          isLast: i == _steps.length - 1,
                        ),
                    ],
                  );
                },
              ),
            ],
          ),
        );
      },
    );
  }

  _StepProgress _stepProgress({
    required _PipelineStep step,
    required Set<String> completedSet,
    required String? activeNode,
    required bool isStreaming,
    required bool isInterrupted,
    required AgentStateSnapshot? snapshot,
    required bool workflowComplete,
  }) {
    final nodesDone = step.nodes.where(completedSet.contains).length;
    final anyDone = nodesDone > 0;
    final allDone = nodesDone == step.nodes.length;
    final hasActiveNode = activeNode != null && step.nodes.contains(activeNode);

    final waitingForApproval =
        isInterrupted &&
        step.nodes.contains('approval_agent') &&
        snapshot?.approvalStatus == 'pending';
    final waitingForReview =
        isInterrupted &&
        step.nodes.contains('technical_review_agent') &&
        (snapshot?.hasActiveTechnicalHolds ?? false);

    if (waitingForApproval || waitingForReview) {
      return const _StepProgress(waiting: true, active: true);
    }
    if (workflowComplete && (anyDone || snapshot != null)) {
      return const _StepProgress(done: true);
    }
    if (allDone && !hasActiveNode) {
      return const _StepProgress(done: true);
    }
    if (hasActiveNode || (isStreaming && anyDone && !allDone)) {
      return const _StepProgress(active: true);
    }
    if (anyDone) {
      return const _StepProgress(active: true);
    }
    return const _StepProgress();
  }

  Widget _stepIcon(_StepProgress state, {required double size}) {
    if (state.done) {
      return Icon(
        Icons.check_circle_rounded,
        size: size,
        color: AppColors.success,
      );
    }
    if (state.active && controller.isStreaming && !state.waiting) {
      return SizedBox(
        width: size - 2,
        height: size - 2,
        child: const CircularProgressIndicator(
          strokeWidth: 2,
          color: AppColors.primary,
        ),
      );
    }
    if (state.waiting) {
      return Icon(
        Icons.front_hand_outlined,
        size: size - 2,
        color: AppColors.primary,
      );
    }
    if (state.active) {
      return Icon(
        Icons.radio_button_checked_rounded,
        size: size,
        color: AppColors.primary,
      );
    }
    return Icon(
      Icons.radio_button_unchecked_rounded,
      size: size,
      color: AppColors.textSecondary,
    );
  }

  Color _stepLabelColor(_StepProgress state) {
    if (state.done || state.active) return AppColors.textPrimary;
    return AppColors.textSecondary;
  }

  Widget _buildStepColumn({
    required String label,
    required _StepProgress state,
    required bool isLast,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            _stepIcon(state, size: 18),
            Expanded(
              child: Container(
                height: 1,
                margin: const EdgeInsets.symmetric(horizontal: 6),
                color: state.done
                    ? AppColors.success.withValues(alpha: 0.45)
                    : AppColors.glassBorder,
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Padding(
          padding: EdgeInsets.only(right: isLast ? 0 : 10),
          child: Text(
            label,
            style: TextStyle(
              color: _stepLabelColor(state),
              fontSize: 12.5,
              fontWeight: state.active || state.done
                  ? FontWeight.w600
                  : FontWeight.w500,
              height: 1.3,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildStepRow({
    required String label,
    required _StepProgress state,
    required bool isLast,
  }) {
    return Padding(
      padding: EdgeInsets.only(bottom: isLast ? 0 : 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 20, child: _stepIcon(state, size: 18)),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(top: 1),
              child: Text(
                label,
                style: TextStyle(
                  color: _stepLabelColor(state),
                  fontSize: 13.5,
                  fontWeight: state.active || state.done
                      ? FontWeight.w600
                      : FontWeight.w500,
                  height: 1.35,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCompactBar({
    required List<_StepProgress> progress,
    required String statusText,
    required bool isStreaming,
    required bool isInterrupted,
  }) {
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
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
              if (isStreaming)
                const SizedBox(
                  width: 12,
                  height: 12,
                  child: CircularProgressIndicator(
                    strokeWidth: 1.8,
                    color: AppColors.primary,
                  ),
                )
              else
                Icon(
                  isInterrupted
                      ? Icons.front_hand_outlined
                      : Icons.checklist_rounded,
                  size: 15,
                  color: AppColors.primary,
                ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  statusText,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              for (var i = 0; i < progress.length; i++)
                Expanded(
                  child: Container(
                    height: 3,
                    margin: const EdgeInsets.symmetric(horizontal: 1.5),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(2),
                      color: progress[i].done
                          ? AppColors.success
                          : progress[i].active
                          ? AppColors.primary
                          : AppColors.glassBorder,
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _PipelineStep {
  final String label;
  final List<String> nodes;

  const _PipelineStep({required this.label, required this.nodes});
}

class _StepProgress {
  final bool done;
  final bool active;
  final bool waiting;

  const _StepProgress({
    this.done = false,
    this.active = false,
    this.waiting = false,
  });
}
