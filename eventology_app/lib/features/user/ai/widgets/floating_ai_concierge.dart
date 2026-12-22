import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_colors.dart';
import '../services/agent_api_service.dart';
import 'agent_chat_panel.dart';
import 'agent_pipeline_tracker.dart';

/// Expandable planning assistant chat mounted on the user home screen.
class FloatingAiConcierge extends StatefulWidget {
  const FloatingAiConcierge({super.key});

  @override
  State<FloatingAiConcierge> createState() => _FloatingAiConciergeState();
}

class _FloatingAiConciergeState extends State<FloatingAiConcierge> {
  bool _isOpen = false;

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width >= 960;
    final bottomOffset = isDesktop ? 24.0 : 96.0;
    final rightOffset = isDesktop ? 24.0 : 14.0;

    return Positioned(
      right: rightOffset,
      bottom: bottomOffset,
      child: ListenableBuilder(
        listenable: agentSessionController,
        builder: (context, _) {
          if (!_isOpen) {
            return _buildLauncherPill();
          }

          final panelWidth = isDesktop
              ? 400.0
              : (size.width - 28).clamp(280.0, 400.0).toDouble();
          final panelHeight = isDesktop
              ? 560.0
              : (size.height - bottomOffset - 90)
                    .clamp(320.0, 480.0)
                    .toDouble();

          return Material(
            color: Colors.transparent,
            elevation: 12,
            shadowColor: Colors.black.withValues(alpha: 0.45),
            borderRadius: BorderRadius.circular(16),
            child: Container(
              width: panelWidth,
              height: panelHeight,
              decoration: BoxDecoration(
                color: AppColors.background,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.glassBorder),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: Column(
                  children: [
                    _buildHeader(context),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(10, 10, 10, 6),
                      child: AgentPipelineTracker(
                        controller: agentSessionController,
                        compact: true,
                      ),
                    ),
                    Expanded(
                      child: AgentChatPanel(
                        controller: agentSessionController,
                        isCompact: true,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildLauncherPill() {
    final isStreaming = agentSessionController.isStreaming;
    final hasSession = agentSessionController.conversationId != null;
    final label = isStreaming
        ? 'Planning your event...'
        : hasSession
        ? 'Resume planning'
        : 'Planning assistant';

    return Material(
      color: Colors.transparent,
      elevation: 8,
      shadowColor: Colors.black.withValues(alpha: 0.45),
      borderRadius: BorderRadius.circular(12),
      child: Semantics(
        button: true,
        label: hasSession
            ? 'Resume planning assistant'
            : 'Open planning assistant',
        child: InkWell(
          onTap: () => setState(() => _isOpen = true),
          borderRadius: BorderRadius.circular(12),
          child: Ink(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (isStreaming)
                  const SizedBox(
                    width: 15,
                    height: 15,
                    child: CircularProgressIndicator(
                      strokeWidth: 1.8,
                      color: AppColors.primary,
                    ),
                  )
                else
                  const Icon(
                    Icons.chat_bubble_outline_rounded,
                    size: 16,
                    color: AppColors.primary,
                  ),
                const SizedBox(width: 9),
                Text(
                  label,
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
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 8, 6, 8),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: AppColors.surfaceLighter,
              borderRadius: BorderRadius.circular(9),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: const Icon(
              Icons.chat_bubble_outline_rounded,
              color: AppColors.primary,
              size: 16,
            ),
          ),
          const SizedBox(width: 10),
          const Expanded(
            child: Text(
              'Planning assistant',
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          IconButton(
            onPressed: () {
              setState(() => _isOpen = false);
              context.push('/ai-chat');
            },
            tooltip: 'Open full workspace',
            icon: const Icon(
              Icons.open_in_full_rounded,
              color: AppColors.textSecondary,
              size: 18,
            ),
            constraints: const BoxConstraints(minWidth: 42, minHeight: 42),
          ),
          IconButton(
            onPressed: () => setState(() => _isOpen = false),
            tooltip: 'Minimize chat',
            icon: const Icon(
              Icons.close_rounded,
              color: AppColors.textSecondary,
              size: 20,
            ),
            constraints: const BoxConstraints(minWidth: 42, minHeight: 42),
          ),
        ],
      ),
    );
  }
}
