import 'dart:async';

import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../models/live_operations_models.dart';
import '../services/live_operations_client_service.dart';

class CrewStationScreen extends StatefulWidget {
  final String eventId;
  final String initialStationId;
  final String? eventTitle;
  final LiveOperationsClientService? service;

  const CrewStationScreen({
    super.key,
    required this.eventId,
    this.initialStationId = 'foh_audio',
    this.eventTitle,
    this.service,
  });

  @override
  State<CrewStationScreen> createState() => _CrewStationScreenState();
}

class _CrewStationScreenState extends State<CrewStationScreen> {
  late final LiveOperationsClientService _service;
  late String _selectedStationId;
  LiveOperationsSession? _session;
  StreamSubscription<LiveOperationsSession>? _streamSubscription;
  bool _isLoading = true;
  String? _errorMessage;

  final Map<String, Map<String, dynamic>> _stationConfig = {
    'foh_audio': {
      'name': 'FOH Audio Mix',
      'role': 'A1 Audio Lead',
      'icon': Icons.volume_up_outlined,
      'color': AppColors.info,
      'dept': 'audio',
    },
    'lighting_ld': {
      'name': 'Lighting Console',
      'role': 'Lead LD Designer',
      'icon': Icons.lightbulb_outline,
      'color': AppColors.warning,
      'dept': 'lighting',
    },
    'video_director': {
      'name': 'Video & LED Control',
      'role': 'V1 Video Director',
      'icon': Icons.tv_outlined,
      'color': AppColors.info,
      'dept': 'video',
    },
    'stage_manager': {
      'name': 'Stage Left Caller',
      'role': 'Production Stage Manager',
      'icon': Icons.record_voice_over_outlined,
      'color': AppColors.info,
      'dept': 'staging',
    },
    'rigging_lead': {
      'name': 'Rigging & Truss Lead',
      'role': 'Head Rigger',
      'icon': Icons.architecture_outlined,
      'color': AppColors.warning,
      'dept': 'rigging',
    },
    'catering_lead': {
      'name': 'Banquet & Hospitality',
      'role': 'Catering Supervisor',
      'icon': Icons.restaurant_outlined,
      'color': AppColors.success,
      'dept': 'catering',
    },
    'security_lead': {
      'name': 'Perimeter Safety',
      'role': 'Chief Security Officer',
      'icon': Icons.security_outlined,
      'color': AppColors.error,
      'dept': 'security',
    },
  };

  @override
  void initState() {
    super.initState();
    _service = widget.service ?? LiveOperationsClientService();
    _selectedStationId = widget.initialStationId;
    _startLiveStream();
  }

  @override
  void dispose() {
    _streamSubscription?.cancel();
    super.dispose();
  }

  void _startLiveStream() {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    _streamSubscription?.cancel();
    _streamSubscription = _service
        .streamSession(widget.eventId)
        .listen(
          (session) {
            if (mounted) {
              setState(() {
                _session = session;
                _isLoading = false;
              });
            }
          },
          onError: (err) {
            if (mounted && _session == null) {
              setState(() {
                _errorMessage = err.toString();
                _isLoading = false;
              });
            }
          },
        );
  }

  StationTelemetry? get _currentTelemetry {
    if (_session == null) return null;
    return _session!.stations[_selectedStationId];
  }

  Future<void> _toggleReadyStatus() async {
    final telemetry = _currentTelemetry;
    if (telemetry == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No telemetry has been received for this station yet.'),
        ),
      );
      return;
    }

    final newStatus = telemetry.status == 'CHECKED_IN'
        ? 'STANDBY'
        : 'CHECKED_IN';
    try {
      final updated = await _service.updateStationTelemetry(
        widget.eventId,
        _selectedStationId,
        newStatus,
        operatorName: telemetry.operatorName,
      );
      if (!mounted) return;
      setState(() {
        _session = updated;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            updated.isDemo
                ? 'Demo preview: station marked $newStatus. Nothing was sent to the show.'
                : 'Station reported $newStatus.',
          ),
          duration: const Duration(seconds: 2),
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't update this station. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  void _openReportIssueModal() {
    final telemetry = _currentTelemetry;
    final textController = TextEditingController(
      text: telemetry?.activeIssue ?? '',
    );
    String selectedStatus = 'ACTION_REQUIRED';

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          backgroundColor: AppColors.surface,
          title: Row(
            children: [
              const Icon(
                Icons.report_problem_outlined,
                color: AppColors.warning,
              ),
              const SizedBox(width: 8),
              Text(
                'Report Issue: ${_stationConfig[_selectedStationId]?['name']}',
                style: const TextStyle(
                  fontSize: 15,
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Severity / Status:',
                style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  ChoiceChip(
                    label: const Text(
                      'ATTENTION REQUIRED',
                      style: TextStyle(fontSize: 12),
                    ),
                    selected: selectedStatus == 'ACTION_REQUIRED',
                    selectedColor: AppColors.warning,
                    onSelected: (val) {
                      if (val)
                        setModalState(() => selectedStatus = 'ACTION_REQUIRED');
                    },
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: const Text(
                      'CRITICAL',
                      style: TextStyle(fontSize: 12),
                    ),
                    selected: selectedStatus == 'CRITICAL_ISSUE',
                    selectedColor: AppColors.error,
                    onSelected: (val) {
                      if (val)
                        setModalState(() => selectedStatus = 'CRITICAL_ISSUE');
                    },
                  ),
                ],
              ),
              const SizedBox(height: 14),
              const Text(
                'Quick Observation Presets:',
                style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children:
                    [
                      'Signal / RF Dropout',
                      'Cable Slack',
                      'Power Fluctuation',
                      'Talent Late',
                      'Catering Service Lag',
                      'All Clear',
                    ].map((preset) {
                      return ActionChip(
                        label: Text(
                          preset,
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        backgroundColor: const Color(0xFF252C3D),
                        onPressed: () {
                          if (preset == 'All Clear') {
                            textController.clear();
                            setModalState(() => selectedStatus = 'CHECKED_IN');
                          } else {
                            textController.text = preset;
                          }
                        },
                      );
                    }).toList(),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: textController,
                decoration: const InputDecoration(
                  labelText: 'Custom Notes for Stage Manager',
                  border: OutlineInputBorder(),
                ),
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13,
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text(
                'Cancel',
                style: TextStyle(color: AppColors.textSecondary),
              ),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
              ),
              onPressed: () async {
                Navigator.pop(ctx);
                try {
                  final updated = await _service.updateStationTelemetry(
                    widget.eventId,
                    _selectedStationId,
                    selectedStatus,
                    activeIssue: textController.text.trim().isEmpty
                        ? null
                        : textController.text.trim(),
                  );
                  if (!mounted) return;
                  setState(() {
                    _session = updated;
                  });
                  if (updated.isDemo) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'Demo preview: alert saved locally. Nothing was sent to the show.',
                        ),
                      ),
                    );
                  }
                } catch (_) {
                  if (!mounted) return;
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        "Couldn't send this alert. Check your connection and try again.",
                      ),
                    ),
                  );
                }
              },
              child: const Text(
                'Send Alert',
                style: TextStyle(
                  color: Colors.black,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Color _getStatusColor(String status) {
    switch (status) {
      case 'CHECKED_IN':
        return AppColors.success;
      case 'STANDBY':
        return AppColors.warning;
      case 'ACTION_REQUIRED':
        return AppColors.warning;
      case 'CRITICAL_ISSUE':
        return AppColors.error;
      case 'OFFLINE':
      default:
        return AppColors.textSecondary;
    }
  }

  @override
  Widget build(BuildContext context) {
    final config =
        _stationConfig[_selectedStationId] ?? _stationConfig['foh_audio']!;
    final stationName = config['name'] as String;
    final stationRole = config['role'] as String;
    final stationIcon = config['icon'] as IconData;
    final stationColor = config['color'] as Color;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        elevation: 0,
        title: Row(
          children: [
            Icon(stationIcon, color: stationColor, size: 20),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    stationName,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  Text(
                    '$stationRole · ${widget.eventTitle ?? "Stage station"}',
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppColors.textSecondary,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          // Station Selector Dropdown
          DropdownButton<String>(
            value: _selectedStationId,
            dropdownColor: AppColors.surface,
            underline: const SizedBox.shrink(),
            icon: const Icon(Icons.swap_horiz, color: AppColors.textSecondary),
            items: _stationConfig.entries.map((e) {
              return DropdownMenuItem<String>(
                value: e.key,
                child: Row(
                  children: [
                    Icon(
                      e.value['icon'] as IconData,
                      size: 14,
                      color: e.value['color'] as Color,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      e.value['name'] as String,
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ],
                ),
              );
            }).toList(),
            onChanged: (val) {
              if (val != null) setState(() => _selectedStationId = val);
            },
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _errorMessage != null
          ? Center(
              child: Text(
                _errorMessage!,
                style: const TextStyle(color: AppColors.error),
              ),
            )
          : _session == null
          ? const Center(
              child: Text(
                'No active session found',
                style: TextStyle(color: AppColors.textPrimary),
              ),
            )
          : _buildStationDashboard(config),
    );
  }

  Widget _buildStationDashboard(Map<String, dynamic> config) {
    final session = _session!;
    final telemetry = _currentTelemetry;
    final isHold = session.isAllStopHeld;
    final currentStatus = telemetry?.status ?? 'OFFLINE';
    final hasIssue =
        telemetry?.activeIssue != null && telemetry!.activeIssue!.isNotEmpty;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (session.isDemo) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: AppColors.warning.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(
                  color: AppColors.warning.withValues(alpha: 0.35),
                ),
              ),
              child: const Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.info_outline_rounded,
                    size: 16,
                    color: AppColors.warning,
                  ),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Demo preview - not connected to a live show. Status changes here stay in this preview.',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 12.5,
                        height: 1.4,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
          // 1. Emergency Safety Hold Alert
          if (isHold) ...[
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.error,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.error, width: 2),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.emergency,
                    color: AppColors.textPrimary,
                    size: 32,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'SAFETY ALL-STOP ENGAGED',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 15,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        Text(
                          session.allStopReason ??
                              'All stage actions frozen by Stage Manager.',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],

          // 2. Station Operator Readiness Card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: _getStatusColor(currentStatus).withValues(alpha: 0.5),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 12,
                          height: 12,
                          decoration: BoxDecoration(
                            color: _getStatusColor(currentStatus),
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'STATION STATUS: $currentStatus',
                          style: TextStyle(
                            fontFamily: 'monospace',
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                            color: _getStatusColor(currentStatus),
                          ),
                        ),
                      ],
                    ),
                    InkWell(
                      onTap: _openReportIssueModal,
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: hasIssue
                              ? AppColors.warning.withValues(alpha: 0.2)
                              : AppColors.textPrimary.withValues(alpha: 0.05),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(
                            color: hasIssue
                                ? AppColors.warning
                                : AppColors.glassBorder,
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              Icons.report_problem,
                              size: 14,
                              color: hasIssue
                                  ? AppColors.warning
                                  : AppColors.textSecondary,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              hasIssue ? 'Active Issue' : 'Report Issue',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                color: hasIssue
                                    ? AppColors.warning
                                    : AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
                if (hasIssue) ...[
                  const SizedBox(height: 8),
                  Text(
                    'Observation: ${telemetry.activeIssue}',
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppColors.warning,
                      fontStyle: FontStyle.italic,
                    ),
                  ),
                ],
                const SizedBox(height: 14),

                // Giant 1-Tap Ready Button
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: currentStatus == 'CHECKED_IN'
                        ? AppColors.success
                        : AppColors.warning,
                    foregroundColor: Colors.black,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  icon: Icon(
                    currentStatus == 'CHECKED_IN'
                        ? Icons.check_circle
                        : Icons.pan_tool_alt,
                    size: 20,
                  ),
                  label: Text(
                    currentStatus == 'CHECKED_IN'
                        ? 'STATION READY (ACKNOWLEDGED)'
                        : 'ACKNOWLEDGE STANDBY (TAP READY)',
                    style: const TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 13,
                      letterSpacing: 0.5,
                    ),
                  ),
                  onPressed: _toggleReadyStatus,
                ),
              ],
            ),
          ),

          const SizedBox(height: 20),

          // 3. Current Live Cue with Departmental Focus
          _buildDepartmentActiveCue(session, config['dept'] as String),

          const SizedBox(height: 20),

          // 4. Department Filtered Cue Schedule
          _buildDepartmentCueSchedule(session, config['dept'] as String),
        ],
      ),
    );
  }

  Widget _buildDepartmentActiveCue(LiveOperationsSession session, String dept) {
    final activeCue =
        session.cues.isNotEmpty && session.currentCueIndex < session.cues.length
        ? session.cues[session.currentCueIndex]
        : null;

    if (activeCue == null) {
      return const SizedBox.shrink();
    }

    final String? deptInstruction = _getDepartmentInstruction(activeCue, dept);

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: activeCue.executionStatus == 'ACTIVE'
              ? AppColors.success
              : AppColors.glassBorder,
          width: 1.5,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  'NOW LIVE • ${activeCue.cueNumber}',
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.bold,
                    color: AppColors.primary,
                    fontSize: 12,
                  ),
                ),
              ),
              Text(
                activeCue.scheduledTime,
                style: const TextStyle(
                  fontFamily: 'monospace',
                  color: AppColors.textSecondary,
                  fontSize: 12,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            activeCue.title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 14),

          // High-contrast Department Instruction Highlight
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.background,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.info.withValues(alpha: 0.4)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.tune, color: AppColors.info, size: 16),
                    SizedBox(width: 6),
                    Text(
                      'YOUR STATION CALLOUT',
                      style: TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: AppColors.info,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  deptInstruction ?? activeCue.actionSummary,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                    color: AppColors.textPrimary,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDepartmentCueSchedule(
    LiveOperationsSession session,
    String dept,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'UPCOMING CUES FOR THIS STATION',
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.bold,
            letterSpacing: 1.0,
            color: AppColors.textSecondary,
          ),
        ),
        const SizedBox(height: 10),
        ListView.separated(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: session.cues.length,
          separatorBuilder: (context, index) => const SizedBox(height: 8),
          itemBuilder: (context, index) {
            final cue = session.cues[index];
            final isCurrent = index == session.currentCueIndex;
            final deptInstruction = _getDepartmentInstruction(cue, dept);

            return Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: isCurrent ? const Color(0xFF22293A) : AppColors.surface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(
                  color: isCurrent ? AppColors.primary : AppColors.glassBorder,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${cue.cueNumber} • ${cue.title}',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: isCurrent
                              ? FontWeight.bold
                              : FontWeight.w500,
                          color: isCurrent
                              ? AppColors.textPrimary
                              : AppColors.textSecondary,
                        ),
                      ),
                      Text(
                        cue.scheduledTime,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 12,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  if (deptInstruction != null) ...[
                    const SizedBox(height: 6),
                    Text(
                      deptInstruction,
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.info,
                      ),
                    ),
                  ],
                ],
              ),
            );
          },
        ),
      ],
    );
  }

  String? _getDepartmentInstruction(LiveCueState cue, String dept) {
    switch (dept) {
      case 'audio':
        return cue.audioCue;
      case 'lighting':
        return cue.lightingCue;
      case 'video':
        return cue.videoCue;
      case 'staging':
        return cue.stageCue ?? cue.actionSummary;
      case 'rigging':
        return cue.contingencyAction ?? cue.actionSummary;
      case 'catering':
        return cue.actionSummary;
      case 'security':
        return cue.contingencyAction ?? 'Perimeter clear';
      default:
        return cue.actionSummary;
    }
  }
}
