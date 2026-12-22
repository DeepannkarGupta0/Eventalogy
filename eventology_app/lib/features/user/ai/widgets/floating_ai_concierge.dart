import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_colors.dart';
import '../services/agent_api_service.dart';
import 'agent_chat_panel.dart';
import 'agent_pipeline_tracker.dart';

/// Persistent expandable AI Concierge chat widget mounted on the user shell / home screen.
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

          final panelWidth =
              isDesktop ? 400.0 : (size.width - 28).clamp(280.0, 390.0);
          final panelHeight = isDesktop
              ? 560.0
              : (size.height - bottomOffset - 90).clamp(320.0, 480.0);

          return Material(
            color: Colors.transparent,
            elevation: 8,
            borderRadius: BorderRadius.circular(14),
            child: Container(
              width: panelWidth,
              height: panelHeight,
              decoration: BoxDecoration(
                color: AppColors.background,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: AppColors.glassBorder,
                  width: 1,
                ),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Column(
                  children: [
                    _buildHeader(context),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(10, 8, 10, 4),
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

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => setState(() => _isOpen = true),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.glassBorder, width: 1),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (isStreaming)
                const SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(
                    strokeWidth: 1.8,
                    color: AppColors.primary,
                  ),
                )
              else
                Container(
                  width: 7,
                  height: 7,
                  decoration: const BoxDecoration(
                    color: AppColors.primary,
                    shape: BoxShape.circle,
                  ),
                ),
              const SizedBox(width: 9),
              Text(
                isStreaming
                    ? 'Planning your event...'
                    : hasSession
                        ? 'Resume AI Plan'
                        : 'AI Concierge',
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: AppColors.surfaceLighter,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: const Icon(
              Icons.hub_outlined,
              color: AppColors.primary,
              size: 15,
            ),
          ),
          const SizedBox(width: 8),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Live AI Event Concierge',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Text(
                  'Event Planning Assistant',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 10.5,
                  ),
                ),
              ],
            ),
          ),
          TextButton.icon(
            onPressed: () {
              setState(() => _isOpen = false);
              context.push('/ai-chat');
            },
            icon: const Icon(
              Icons.open_in_full_rounded,
              size: 13,
              color: AppColors.textPrimary,
            ),
            label: const Text(
              'Split View',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 11.5,
                fontWeight: FontWeight.w500,
              ),
            ),
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              minimumSize: Size.zero,
            ),
          ),
          IconButton(
            onPressed: () => setState(() => _isOpen = false),
            icon: const Icon(
              Icons.close_rounded,
              color: AppColors.textSecondary,
              size: 18,
            ),
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
            tooltip: 'Minimize Chat',
          ),
        ],
      ),
    );
  }
}
