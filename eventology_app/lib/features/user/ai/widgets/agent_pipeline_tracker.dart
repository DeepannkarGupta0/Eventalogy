import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../models/agent_workflow_models.dart';
import '../services/agent_api_service.dart';

class AgentPipelineTracker extends StatelessWidget {
  final AgentSessionController controller;
  final bool compact;

  const AgentPipelineTracker({
    super.key,
    required this.controller,
    this.compact = false,
  });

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
        final activeNode = controller.activeNode ??
            (controller.isStreaming ? snapshot?.currentAgent : null);
        final isInterrupted = controller.isInterrupted;

        int completedCount = 0;
        for (final node in kAgentPipelineCatalog) {
          if (completedSet.contains(node.nodeId)) {
            completedCount++;
          }
        }

        if (compact) {
          return _buildCompactBar(
            completedCount: completedCount,
            completedSet: completedSet,
            activeNode: activeNode,
            isInterrupted: isInterrupted,
          );
        }

        return Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder, width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceLighter,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    child: const Icon(
                      Icons.hub_outlined,
                      color: AppColors.primary,
                      size: 16,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          '14-AGENT ORCHESTRATION',
                          style: TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 1.4,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          controller.isStreaming
                              ? 'Running: ${_labelFor(activeNode)}'
                              : isInterrupted
                                  ? 'Paused at Verification Gate'
                                  : '$completedCount / ${kAgentPipelineCatalog.length} Agents Ready',
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceLighter,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: controller.isStreaming || isInterrupted
                            ? AppColors.primary.withValues(alpha: 0.45)
                            : AppColors.glassBorder,
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (controller.isStreaming)
                          const SizedBox(
                            width: 10,
                            height: 10,
                            child: CircularProgressIndicator(
                              strokeWidth: 1.8,
                              color: AppColors.primary,
                            ),
                          )
                        else
                          Container(
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(
                              color: isInterrupted
                                  ? AppColors.primary
                                  : completedCount > 0
                                      ? AppColors.success
                                      : AppColors.textSecondary,
                              shape: BoxShape.circle,
                            ),
                          ),
                        const SizedBox(width: 6),
                        Text(
                          controller.isStreaming
                              ? 'LIVE'
                              : isInterrupted
                                  ? 'APPROVAL'
                                  : '$completedCount/14',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w600,
                            color: controller.isStreaming || isInterrupted
                                ? AppColors.primary
                                : AppColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: kAgentPipelineCatalog.map((node) {
                  final isActive =
                      controller.isStreaming && activeNode == node.nodeId;
                  final isDone = completedSet.contains(node.nodeId);
                  final isWaitingGate = isInterrupted &&
                      ((node.nodeId == 'approval_agent' &&
                              snapshot?.approvalStatus == 'pending') ||
                          (node.nodeId == 'technical_review_agent' &&
                              (snapshot?.hasActiveTechnicalHolds ?? false)));

                  Color borderColor = AppColors.glassBorder;
                  Color bgColor = AppColors.surfaceLighter;
                  Color iconColor = AppColors.textSecondary;
                  IconData iconData = Icons.radio_button_unchecked;

                  if (isActive || isWaitingGate) {
                    borderColor = AppColors.primary.withValues(alpha: 0.55);
                    iconColor = AppColors.primary;
                    iconData = isWaitingGate
                        ? Icons.front_hand_outlined
                        : Icons.sync_rounded;
                  } else if (isDone) {
                    borderColor = AppColors.success.withValues(alpha: 0.45);
                    iconColor = AppColors.success;
                    iconData = Icons.check_circle_outline_rounded;
                  }

                  return Tooltip(
                    message: '${node.title} (${node.mode}): ${node.role}',
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: bgColor,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: borderColor, width: 1),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          isActive
                              ? const SizedBox(
                                  width: 11,
                                  height: 11,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 1.8,
                                    color: AppColors.primary,
                                  ),
                                )
                              : Icon(iconData, size: 13, color: iconColor),
                          const SizedBox(width: 6),
                          Text(
                            node.title,
                            style: TextStyle(
                              color: isDone || isActive || isWaitingGate
                                  ? AppColors.textPrimary
                                  : AppColors.textSecondary,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            node.mode == 'Deterministic'
                                ? 'DET'
                                : node.mode == 'Human Gate'
                                    ? 'GATE'
                                    : node.mode.toUpperCase(),
                            style: TextStyle(
                              color: node.mode == 'Human Gate'
                                  ? AppColors.primary
                                  : AppColors.textSecondary,
                              fontSize: 9,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildCompactBar({
    required int completedCount,
    required Set<String> completedSet,
    required String? activeNode,
    required bool isInterrupted,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.glassBorder, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (controller.isStreaming)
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
                  isInterrupted ? Icons.pause_circle_outline : Icons.hub_outlined,
                  size: 14,
                  color: AppColors.primary,
                ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  controller.isStreaming
                      ? 'Running ${_labelFor(activeNode)}...'
                      : isInterrupted
                          ? 'Awaiting verification gate ($completedCount/14)'
                          : '$completedCount / 14 agents ready',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
              Text(
                '$completedCount/14',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: kAgentPipelineCatalog.map((node) {
              final isActive =
                  controller.isStreaming && activeNode == node.nodeId;
              final isDone = completedSet.contains(node.nodeId);
              return Expanded(
                child: Container(
                  height: 2.5,
                  margin: const EdgeInsets.symmetric(horizontal: 1),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(2),
                    color: isActive
                        ? AppColors.primary
                        : isDone
                            ? AppColors.success
                            : AppColors.glassBorder,
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  String _labelFor(String? nodeId) {
    if (nodeId == null || nodeId.isEmpty) return 'Orchestrator';
    for (final item in kAgentPipelineCatalog) {
      if (item.nodeId == nodeId) return item.title;
    }
    return nodeId;
  }
}
