import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_colors.dart';
import '../../../models/design_plan_model.dart';
import '../../../models/equipment_item_model.dart';
import '../../../services/artifact_action_service.dart';
import '../../../services/analytics_service.dart';
import '../../../services/design_api_service.dart';
import '../planner/web_photo_picker_stub.dart'
    if (dart.library.html) '../planner/web_photo_picker_web.dart';
import 'widgets/design_canvas.dart';
import 'widgets/design_3d_viewer.dart';
import 'widgets/design_share_dialog.dart';

class DesignStudioScreen extends StatefulWidget {
  final String? initialDesignId;

  const DesignStudioScreen({super.key, this.initialDesignId});

  @override
  State<DesignStudioScreen> createState() => _DesignStudioScreenState();
}

class _DesignStudioScreenState extends State<DesignStudioScreen> {
  final _api = DesignApiService();

  final _titleCtrl = TextEditingController(text: '');
  final _guestCtrl = TextEditingController(text: '120');
  final _lengthCtrl = TextEditingController(text: '24');
  final _widthCtrl = TextEditingController(text: '20');
  final _ceilingCtrl = TextEditingController(text: '3.5');

  String _eventType = 'wedding';
  String _layoutMode = 'auto';
  bool _openSky = false;
  String _roomShape = 'rect';
  final _notchWidthCtrl = TextEditingController(text: '6');
  final _notchDepthCtrl = TextEditingController(text: '8');
  final List<PickedSpacePhoto> _roomPhotos = [];

  bool _loading = true;
  bool _generating = false;
  bool _saving = false;
  String? _loadError;

  List<DesignPlanModel> _designs = [];
  List<EquipmentItemModel> _equipment = [];
  List<DesignKitModel> _kits = [];
  List<DesignVenueOptionModel> _venues = [];
  List<DesignEventOptionModel> _events = [];
  String _selectedVenueId = '';
  String _selectedEventId = '';
  String _selectedWorkflowId = '';
  DesignPlanModel? _current;
  Set<String> _selectedIds = {};

  List<DesignHistoryEntryModel> _history = [];
  String? _currentEntryId;
  final List<String> _undoStack = [];
  final List<String> _redoStack = [];
  List<String> _clipboardIds = [];

  final FocusNode _canvasFocus = FocusNode(debugLabel: 'planner-canvas');
  DesignPlanModel? _transformBackup;

  // View options / layer visibility
  Set<String> _hiddenLayers = {};
  bool _showGrid = true;
  bool _showLabels = true;
  bool _showDimensions = true;
  bool _snapToGrid = true;
  bool _show3d = false;
  Map<String, dynamic>? _planDetails;
  Map<String, dynamic>? _aiReview;
  bool _aiReviewLoading = false;
  bool _syncBusy = false;
  String? _lastProcurementWorkflowId;
  String? _lastProcurementEventName;

  String? get _selectedId =>
      _selectedIds.length == 1 ? _selectedIds.first : null;

  static final _inr = NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: 0,
  );

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _guestCtrl.dispose();
    _lengthCtrl.dispose();
    _widthCtrl.dispose();
    _ceilingCtrl.dispose();
    _notchWidthCtrl.dispose();
    _notchDepthCtrl.dispose();
    _canvasFocus.dispose();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    if (mounted) {
      setState(() {
        _loading = true;
        _loadError = null;
      });
    }
    try {
      final results = await Future.wait([
        _api.list(),
        _api.equipmentCatalog(),
        _api.venues(),
        _api.events(),
        _api.kits(),
      ]);
      if (!mounted) return;
      final designs = results[0] as List<DesignPlanModel>;
      final equipment = results[1] as List<EquipmentItemModel>;
      final venues = results[2] as List<DesignVenueOptionModel>;
      final events = results[3] as List<DesignEventOptionModel>;
      final kits = results[4] as List<DesignKitModel>;
      DesignPlanModel? current;
      if (widget.initialDesignId != null &&
          widget.initialDesignId!.isNotEmpty) {
        try {
          current = await _api.getDesign(widget.initialDesignId!);
        } catch (_) {}
      }
      current ??= designs.isNotEmpty ? designs.first : null;
      List<DesignHistoryEntryModel> history = [];
      String? entryId;
      if (current != null && current.designId.isNotEmpty) {
        try {
          history = await _api.history(current.designId);
          if (history.isNotEmpty) entryId = history.first.entryId;
        } catch (_) {}
      }
      if (!mounted) return;
      setState(() {
        _designs = designs;
        _equipment = equipment;
        _kits = kits;
        _venues = venues;
        _events = events;
        _current = current;
        _selectedIds = {};
        _selectedVenueId = current?.venueId ?? '';
        _selectedEventId = current?.eventId ?? '';
        _selectedWorkflowId = current?.workflowId ?? '';
        _history = history;
        _currentEntryId = entryId;
        _undoStack.clear();
        _redoStack.clear();
        _transformBackup = null;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadError = e.toString();
        _loading = false;
      });
    }
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  Future<bool> _confirm(
    String title,
    String message, {
    String? confirmLabel,
    bool destructive = false,
  }) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        title: Text(
          title,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w700,
          ),
        ),
        content: Text(
          message,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13.5,
            height: 1.45,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text(
              'Cancel',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: destructive
                  ? AppColors.error
                  : AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(0, 42),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(9),
              ),
            ),
            child: Text(
              confirmLabel ?? 'Confirm',
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
            ),
          ),
        ],
      ),
    );
    return result == true;
  }

  void _replaceInList(DesignPlanModel updated) {
    _designs = [
      updated,
      ..._designs.where((d) => d.designId != updated.designId),
    ];
  }

  Future<void> _refreshHistory(String designId) async {
    try {
      final entries = await _api.history(designId);
      if (!mounted || _current?.designId != designId) return;
      setState(() {
        _history = entries;
        if (entries.isNotEmpty) _currentEntryId = entries.first.entryId;
      });
      await _refreshPlanDetails(designId);
    } catch (_) {}
  }

  Future<void> _refreshPlanDetails(String designId) async {
    try {
      final details = await _api.planDetails(designId);
      if (!mounted || _current?.designId != designId) return;
      setState(() => _planDetails = details);
    } catch (_) {}
  }

  Future<void> _sendFeedback(String decision) async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return;
    final reasonCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        title: Text(
          decision == 'accepted'
              ? 'Accept this plan?'
              : decision == 'rejected'
              ? 'Reject this plan?'
              : 'What needs changing?',
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
        content: SizedBox(
          width: 380,
          child: TextField(
            controller: reasonCtrl,
            maxLines: 3,
            style: const TextStyle(color: AppColors.textPrimary, fontSize: 13),
            decoration: InputDecoration(
              hintText: 'Optional note for the planning team',
              hintStyle: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
              filled: true,
              fillColor: AppColors.surfaceLighter.withValues(alpha: 0.5),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(9),
                borderSide: const BorderSide(color: AppColors.glassBorder),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(9),
                borderSide: const BorderSide(color: AppColors.glassBorder),
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text(
              'Cancel',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: decision == 'accepted'
                  ? AppColors.success
                  : decision == 'rejected'
                  ? AppColors.error
                  : AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(0, 42),
            ),
            child: const Text(
              'Send feedback',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
            ),
          ),
        ],
      ),
    );
    final text = reasonCtrl.text.trim();
    reasonCtrl.dispose();
    if (confirmed != true) return;
    try {
      await _api.submitFeedback(
        plan.designId,
        decision: decision,
        reason: text,
        tags: [decision],
      );
      _showMessage('Thanks — feedback saved to improve future plans.');
    } catch (e) {
      _showMessage(e.toString());
    }
  }

  Future<void> _openDesign(DesignPlanModel design) async {
    if (_saving) return;
    setState(() {
      _current = design;
      _selectedIds = {};
      _undoStack.clear();
      _redoStack.clear();
      _transformBackup = null;
      _history = [];
      _currentEntryId = null;
      _titleCtrl.text = design.eventTitle ?? '';
      _guestCtrl.text = '${design.guestCount}';
      _lengthCtrl.text = _fmt(design.lengthM);
      _widthCtrl.text = _fmt(design.widthM);
      _ceilingCtrl.text = design.openSky
          ? ''
          : _fmt(design.ceilingHeightM ?? 3.5);
      _eventType = design.eventType;
      _layoutMode = design.layoutMode;
      _openSky = design.openSky;
      _selectedVenueId = design.venueId ?? '';
      _selectedEventId = design.eventId ?? '';
      _selectedWorkflowId = design.workflowId ?? '';
      _planDetails = null;
      _aiReview = null;
      _show3d = false;
    });
    if (design.designId.isNotEmpty) {
      await _refreshHistory(design.designId);
    }
  }

  Future<void> _refreshReferenceData() async {
    try {
      final results = await Future.wait([_api.venues(), _api.events()]);
      if (!mounted) return;
      setState(() {
        _venues = results[0] as List<DesignVenueOptionModel>;
        _events = results[1] as List<DesignEventOptionModel>;
      });
    } catch (_) {}
  }

  void _newPlan() {
    if (_saving) return;
    setState(() {
      _current = null;
      _selectedIds = {};
      _undoStack.clear();
      _redoStack.clear();
      _transformBackup = null;
      _history = [];
      _currentEntryId = null;
      _selectedVenueId = '';
      _selectedEventId = '';
      _selectedWorkflowId = '';
      _planDetails = null;
      _aiReview = null;
      _show3d = false;
    });
  }

  Future<void> _openShareDialog() async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty) return;
    await showDialog<void>(
      context: context,
      builder: (_) => DesignShareDialog(
        api: _api,
        designId: plan.designId,
        planTitle: plan.eventTitle ?? '${plan.eventTypeLabel} Space Plan',
      ),
    );
  }

  Future<void> _syncOperations() async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _syncBusy) return;
    setState(() => _syncBusy = true);
    try {
      final res = await _api.syncOperations(plan.designId);
      if (!mounted) return;
      final reviews = res['reviews'] is Map
          ? Map<String, dynamic>.from(res['reviews'] as Map)
          : <String, dynamic>{};
      final holds = reviews['holds'] is List
          ? (reviews['holds'] as List).length
          : 0;
      final linkage = res['linkage'] is Map
          ? Map<String, dynamic>.from(res['linkage'] as Map)
          : <String, dynamic>{};
      final liveOps = linkage['liveOps'] is Map
          ? Map<String, dynamic>.from(linkage['liveOps'] as Map)
          : <String, dynamic>{};
      final procurement = linkage['procurement'] is Map
          ? Map<String, dynamic>.from(linkage['procurement'] as Map)
          : <String, dynamic>{};
      final packageCount = procurement['packageCount'] is num
          ? (procurement['packageCount'] as num).toInt()
          : 0;
      final procWorkflowId = procurement['workflowId']?.toString() ?? '';
      final parts = <String>[];
      if (reviews['requested'] == true) {
        parts.add('$holds technical review request(s) queued');
      } else {
        parts.add(
          (reviews['note'] ?? 'No technical review request needed.').toString(),
        );
      }
      if (linkage['eventLinked'] == true) {
        parts.add('plan linked to event');
      }
      if (liveOps['created'] == true) {
        parts.add('live Run-of-Show session prepared');
      }
      if (packageCount > 0) {
        parts.add(
          '$packageCount procurement draft package(s) created (not dispatched)',
        );
      }
      parts.add('Human sign-off is still required.');
      setState(() {
        if (packageCount > 0 && procWorkflowId.isNotEmpty) {
          _lastProcurementWorkflowId = procWorkflowId;
          _lastProcurementEventName = plan.eventTitle ?? 'Space Plan';
        } else {
          _lastProcurementWorkflowId = null;
          _lastProcurementEventName = null;
        }
      });
      _showMessage(parts.join(' · '));
    } catch (e) {
      if (mounted) _showMessage(e.toString());
    } finally {
      if (mounted) setState(() => _syncBusy = false);
    }
  }

  Future<void> _generateAiReview() async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _aiReviewLoading) return;
    setState(() => _aiReviewLoading = true);
    try {
      final review = await _api.aiReview(plan.designId);
      if (!mounted) return;
      setState(() {
        _aiReview = review;
        _aiReviewLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _aiReviewLoading = false);
      _showMessage(e.toString());
    }
  }

  void _selectEvent(String? eventId) {
    final id = eventId ?? '';
    setState(() {
      _selectedEventId = id;
      _selectedWorkflowId = '';
      if (id.isEmpty) return;
      DesignEventOptionModel? event;
      for (final e in _events) {
        if (e.eventId == id) {
          event = e;
          break;
        }
      }
      if (event == null) return;
      _titleCtrl.text = event.title;
      if (event.guestCount != null && event.guestCount! > 0) {
        _guestCtrl.text = '${event.guestCount}';
      }
      if (event.eventType != null &&
          [
            'wedding',
            'corporate_conference',
            'birthday',
          ].contains(event.eventType)) {
        _eventType = event.eventType!;
      }
      _selectedWorkflowId = event.workflowId ?? '';
      final venueId = event.venueId;
      if (venueId != null && venueId.isNotEmpty) {
        _selectedVenueId = venueId;
        for (final v in _venues) {
          if (v.venueId == venueId) {
            _lengthCtrl.text = _fmt(v.lengthM);
            _widthCtrl.text = _fmt(v.widthM);
            _openSky = v.openSky;
            _ceilingCtrl.text = v.openSky ? '' : _fmt(v.ceilingHeightM ?? 3.5);
            break;
          }
        }
      }
    });
  }

  void _selectVenue(String? venueId) {
    final id = venueId ?? '';
    setState(() {
      _selectedVenueId = id;
      if (id.isEmpty) return;
      for (final v in _venues) {
        if (v.venueId == id) {
          _lengthCtrl.text = _fmt(v.lengthM);
          _widthCtrl.text = _fmt(v.widthM);
          _openSky = v.openSky;
          _ceilingCtrl.text = v.openSky ? '' : _fmt(v.ceilingHeightM ?? 3.5);
          break;
        }
      }
    });
  }

  String _layoutLabel(String mode) {
    return const {
          'banquet': 'Banquet',
          'theatre': 'Theatre',
          'cabaret': 'Cabaret',
          'classroom': 'Classroom',
          'cocktail': 'Cocktail standing',
          'exhibition': 'Exhibition / expo',
        }[mode] ??
        mode;
  }

  String _fmt(double v) {
    if (v == v.roundToDouble()) return v.toStringAsFixed(0);
    return v
        .toStringAsFixed(2)
        .replaceFirst(RegExp(r'0+$'), '')
        .replaceFirst(RegExp(r'\.$'), '');
  }

  Future<void> _pickRoomPhotos() async {
    final picked = await pickSpacePhotos(limit: 4);
    if (picked.isEmpty || !mounted) return;
    setState(() {
      for (final p in picked) {
        if (_roomPhotos.length < 4) _roomPhotos.add(p);
      }
    });
  }

  Future<bool?> _confirmRoomDraft(Map<String, dynamic> draft) {
    final dims = draft['dimensions'] is Map
        ? Map<String, dynamic>.from(draft['dimensions'] as Map)
        : <String, dynamic>{};
    final shape = draft['shape']?.toString() == 'l_shape'
        ? 'L-shaped room'
        : 'Rectangle room';
    final notch = draft['notch'] is Map
        ? Map<String, dynamic>.from(draft['notch'] as Map)
        : null;
    final assumptions = draft['assumptions'] is List
        ? (draft['assumptions'] as List).map((e) => e.toString()).toList()
        : <String>[];
    return showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        title: const Text(
          'Confirm room draft',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        content: SizedBox(
          width: 380,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Length ${dims['lengthM']}m × width ${dims['widthM']}m'
                  '${dims['openSky'] == true ? ' · open ground' : ' · height ${dims['ceilingHeightM']}m'}',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '$shape · ${draft['areaM2']} m² usable area'
                  '${notch != null ? ' · notch ${notch['widthM']}m × ${notch['depthM']}m' : ''}',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  '${draft['photoCount'] ?? 0} room photo(s) attached as planning references.',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                  ),
                ),
                for (final line in assumptions) ...[
                  const SizedBox(height: 6),
                  Text(
                    '• $line',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 11.5,
                      height: 1.35,
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                const Text(
                  'Your entered dimensions are the source of truth. Photos are not measurements. Edit the dimensions above if anything is wrong, or confirm to generate the 2D plan.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.5,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Edit details'),
          ),
          ElevatedButton(
            key: const Key('confirm_room_draft_btn'),
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.black,
            ),
            child: const Text('Confirm & generate'),
          ),
        ],
      ),
    );
  }

  Future<void> _generate() async {
    if (_generating || _saving) return;
    final guests = int.tryParse(_guestCtrl.text.trim());
    final length = double.tryParse(_lengthCtrl.text.trim());
    final width = double.tryParse(_widthCtrl.text.trim());
    final ceiling = double.tryParse(_ceilingCtrl.text.trim());

    if (guests == null || guests < 1 || guests > 100000) {
      _showMessage('Enter a guest count between 1 and 100,000.');
      return;
    }
    if (length == null ||
        width == null ||
        length < 3 ||
        width < 3 ||
        length > 500 ||
        width > 500) {
      _showMessage('Room length and width must be between 3m and 500m.');
      return;
    }
    if (!_openSky && (ceiling == null || ceiling <= 0 || ceiling > 100)) {
      _showMessage(
        'Enter a valid ceiling height in metres (more than 0), or choose Open ground for no ceiling limit.',
      );
      return;
    }
    double? notchWidth;
    double? notchDepth;
    if (_roomShape == 'l_shape') {
      notchWidth = double.tryParse(_notchWidthCtrl.text.trim());
      notchDepth = double.tryParse(_notchDepthCtrl.text.trim());
      if (notchWidth == null ||
          notchDepth == null ||
          notchWidth <= 0 ||
          notchDepth <= 0 ||
          notchWidth >= width - 3 ||
          notchDepth >= length - 3) {
        _showMessage(
          'For an L-shaped room, enter a notch width and depth that keep at least 3m in both directions.',
        );
        return;
      }
    }

    final photoRefs = _roomPhotos.map((p) => p.dataUrl).toList();
    if (photoRefs.length == 1) {
      _showMessage(
        'Add 2 to 4 room photos for a draft estimate, or remove the single photo.',
      );
      return;
    }
    if (photoRefs.length >= 2) {
      try {
        final draft = await _api.roomEstimateDraft(
          lengthM: length,
          widthM: width,
          ceilingHeightM: ceiling,
          openSky: _openSky,
          shape: _roomShape,
          notchWidthM: notchWidth,
          notchDepthM: notchDepth,
          photos: photoRefs.take(4).toList(),
          notes: _titleCtrl.text.trim(),
        );
        if (!mounted) return;
        AnalyticsService.instance.track('room_estimate_draft',
            page: '/design-studio',
            properties: {
              'photos': photoRefs.length,
              'shape': _roomShape,
              'areaM2': draft['areaM2'] ?? 0,
            });
        final confirmed = await _confirmRoomDraft(draft);
        if (confirmed != true) return;
        AnalyticsService.instance.track('room_estimate_confirmed',
            page: '/design-studio',
            properties: {'photos': photoRefs.length, 'shape': _roomShape});
      } catch (e) {
        _showMessage(
          e.toString().replaceFirst('Exception: ', '').replaceFirst('DesignApiException: ', ''),
        );
        return;
      }
    }

    setState(() => _generating = true);
    try {
      final body = <String, dynamic>{
        'eventType': _eventType,
        'guestCount': guests,
        'room': {
          'lengthM': length,
          'widthM': width,
          if (_openSky) 'openSky': true else 'ceilingHeightM': ceiling,
          if (_roomShape == 'l_shape') ...{
            'shape': 'l_shape',
            'notch': {'widthM': notchWidth, 'depthM': notchDepth},
          },
          if (photoRefs.isNotEmpty) 'photos': photoRefs.take(4).toList(),
        },
        if (_titleCtrl.text.trim().isNotEmpty)
          'eventTitle': _titleCtrl.text.trim(),
        if (_layoutMode != 'auto') 'layoutMode': _layoutMode,
        if (_selectedVenueId.isNotEmpty) 'venueId': _selectedVenueId,
        if (_selectedEventId.isNotEmpty) 'eventId': _selectedEventId,
        if (_selectedWorkflowId.isNotEmpty) 'workflowId': _selectedWorkflowId,
      };
      final result = await _api.generate(body);
      final plan = result.design;
      if (!mounted) return;
      setState(() {
        _current = plan;
        _selectedIds = {};
        _replaceInList(plan);
        _undoStack.clear();
        _redoStack.clear();
        _transformBackup = null;
        _currentEntryId = result.historyEntryId;
      });
      if (plan.designId.isNotEmpty) await _refreshHistory(plan.designId);
      if (plan.designId.isNotEmpty) {
        AnalyticsService.instance.track('plan_generated',
            page: '/design-studio',
            properties: {'designId': plan.designId, 'shape': plan.roomShape});
      }
      if (!mounted) return;
      setState(() {
        _generating = false;
        _selectedVenueId = plan.venueId ?? _selectedVenueId;
        _selectedEventId = plan.eventId ?? _selectedEventId;
        _selectedWorkflowId = plan.workflowId ?? _selectedWorkflowId;
      });
      if (!plan.validation.passed) {
        _showMessage(
          'Plan generated with ${plan.validation.errorCount} check${plan.validation.errorCount == 1 ? '' : 's'} to review. Drag items or enlarge the room, then check again.',
        );
      } else {
        _showMessage('2D plan generated. Drag any item to edit it.');
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _generating = false);
      _showMessage(e.toString());
    }
  }

  Future<bool> _applyOperations(
    List<Map<String, dynamic>> operations, {
    DesignPlanModel? backup,
    String? label,
    bool recordUndo = true,
  }) async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return false;
    setState(() => _saving = true);
    try {
      final result = await _api.revise(
        plan.designId,
        operations,
        expectedVersion: plan.version,
        label: label,
      );
      if (!mounted) return true;
      final updated = result.design;
      setState(() {
        final previousEntryId = _currentEntryId ?? result.previousEntryId;
        if (recordUndo && previousEntryId != null) {
          _undoStack.add(previousEntryId);
          _redoStack.clear();
        } else if (recordUndo) {
          _redoStack.clear();
        }
        _current = updated;
        _replaceInList(updated);
        _saving = false;
        if (result.historyEntryId != null) {
          _currentEntryId = result.historyEntryId;
        }
        final existingIds = updated.objects.map((o) => o.id).toSet();
        _selectedIds.removeWhere((id) => !existingIds.contains(id));
        _clipboardIds.removeWhere(
          (id) => !existingIds.contains(id) && _clipboardIds.isNotEmpty,
        );
      });
      await _refreshHistory(updated.designId);
      return true;
    } catch (e) {
      if (!mounted) return false;
      setState(() {
        _saving = false;
        if (backup != null) _current = backup;
      });
      _showMessage(e.toString());
      return false;
    }
  }

  Future<void> _onObjectsPreview(Map<String, DesignObjectModel> updated) async {
    final plan = _current;
    if (plan == null || _saving) return;
    _transformBackup ??= plan;
    final objects = plan.objects.map((o) => updated[o.id] ?? o).toList();
    setState(() {
      _current = plan.copyWith(objects: objects);
    });
  }

  Future<void> _onObjectsCommit(
    Map<String, DesignObjectModel> updated,
    String label,
  ) async {
    final backup = _transformBackup;
    _transformBackup = null;
    if (backup == null) return;
    final beforeById = {for (final o in backup.objects) o.id: o};
    final ops = <Map<String, dynamic>>[];
    for (final entry in updated.entries) {
      final before = beforeById[entry.key];
      final after = entry.value;
      if (before == null) continue;
      final patch = <String, dynamic>{};
      if ((before.x - after.x).abs() > 0.0001) patch['x'] = after.x;
      if ((before.y - after.y).abs() > 0.0001) patch['y'] = after.y;
      if ((before.width - after.width).abs() > 0.0001) {
        patch['width'] = after.width;
      }
      if ((before.depth - after.depth).abs() > 0.0001) {
        patch['depth'] = after.depth;
      }
      if ((before.rotation - after.rotation).abs() > 0.0001) {
        patch['rotation'] = after.rotation;
      }
      if (patch.isEmpty) continue;
      ops.add({'op': 'update', 'objectId': after.id, 'patch': patch});
    }
    if (ops.isEmpty) return;
    await _applyOperations(ops, backup: backup, label: label);
  }

  Future<void> _undo() async {
    if (_undoStack.isEmpty || _saving || _current == null) return;
    final currentBefore = _currentEntryId;
    final target = _undoStack.last;
    final ok = await _restoreEntryId(target);
    if (ok && mounted) {
      setState(() {
        if (_undoStack.isNotEmpty && _undoStack.last == target) {
          _undoStack.removeLast();
        } else {
          _undoStack.remove(target);
        }
        if (currentBefore != null) _redoStack.add(currentBefore);
      });
    }
  }

  Future<void> _redo() async {
    if (_redoStack.isEmpty || _saving || _current == null) return;
    final currentBefore = _currentEntryId;
    final target = _redoStack.last;
    final ok = await _restoreEntryId(target);
    if (ok && mounted) {
      setState(() {
        if (_redoStack.isNotEmpty && _redoStack.last == target) {
          _redoStack.removeLast();
        } else {
          _redoStack.remove(target);
        }
        if (currentBefore != null) _undoStack.add(currentBefore);
      });
    }
  }

  Future<bool> _restoreEntryId(String entryId) async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return false;
    setState(() => _saving = true);
    try {
      final result = await _api.restore(plan.designId, entryId);
      if (!mounted) return true;
      setState(() {
        _current = result.design;
        _replaceInList(result.design);
        _saving = false;
        _selectedIds = {};
        _transformBackup = null;
        _currentEntryId = result.historyEntryId;
      });
      await _refreshHistory(result.design.designId);
      return true;
    } catch (e) {
      if (!mounted) return false;
      setState(() => _saving = false);
      _showMessage(e.toString());
      return false;
    }
  }

  Future<void> _restoreHistoryEntry(DesignHistoryEntryModel entry) async {
    if (_saving || _current == null) return;
    if (entry.entryId == _currentEntryId) return;
    final ok = await _restoreEntryId(entry.entryId);
    if (ok && mounted) {
      _showMessage(
        'Restored version ${entry.version} / revision ${entry.revision} as a new revision.',
      );
    }
  }

  DesignObjectModel? get _selected {
    final plan = _current;
    if (plan == null || _selectedId == null) return null;
    for (final o in plan.objects) {
      if (o.id == _selectedId) return o;
    }
    return null;
  }

  List<DesignObjectModel> get _selectedObjects {
    final plan = _current;
    if (plan == null) return const [];
    return plan.objects.where((o) => _selectedIds.contains(o.id)).toList();
  }

  Future<void> _toggleLock() async {
    final obj = _selected;
    if (obj == null) return;
    final ok = await _applyOperations(
      [
        {'op': 'lock', 'objectId': obj.id, 'locked': !obj.locked},
      ],
      backup: _current,
      label: obj.locked ? 'Unlocked ${obj.label}' : 'Locked ${obj.label}',
    );
    if (ok) {
      _showMessage(
        obj.locked
            ? 'Object unlocked.'
            : 'Object locked. Unlock to move or edit it.',
      );
    }
  }

  Future<void> _rotateSelected() async {
    final obj = _selected;
    if (obj == null) return;
    if (obj.locked) {
      _showMessage('Unlock this object before rotating it.');
      return;
    }
    final nextRot = ((obj.rotation + 15) % 360);
    await _applyOperations(
      [
        {
          'op': 'update',
          'objectId': obj.id,
          'patch': {'rotation': nextRot},
        },
      ],
      backup: _current,
      label: 'Rotated ${obj.label}',
    );
  }

  Future<void> _editSelected() async {
    final obj = _selected;
    if (obj == null) return;
    if (obj.locked) {
      _showMessage('Unlock this object before resizing or renaming it.');
      return;
    }
    final patch = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => _EditObjectDialog(object: obj),
    );
    if (patch == null || patch.isEmpty) return;
    await _applyOperations(
      [
        {'op': 'update', 'objectId': obj.id, 'patch': patch},
      ],
      backup: _current,
      label: 'Edited ${obj.label}',
    );
  }

  Future<void> _deleteSelected() async {
    final objs = _selectedObjects;
    if (objs.isEmpty) return;
    if (objs.any((o) => o.locked)) {
      _showMessage(
        'One or more selected objects are locked. Unlock them before deleting.',
      );
      return;
    }
    final confirmed = await _confirm(
      objs.length == 1
          ? 'Remove this object?'
          : 'Remove ${objs.length} objects?',
      objs.length == 1
          ? '"${objs.first.label}" will be removed from the layout. Capacity and BOM are recalculated on the server.'
          : '${objs.length} selected objects will be removed from the layout. Capacity and BOM are recalculated on the server.',
      confirmLabel: objs.length == 1 ? 'Remove object' : 'Remove objects',
      destructive: true,
    );
    if (!confirmed) return;
    final ok = await _applyOperations(
      [
        for (final o in objs) {'op': 'remove', 'objectId': o.id},
      ],
      backup: _current,
      label: objs.length == 1
          ? 'Removed ${objs.first.label}'
          : 'Removed ${objs.length} objects',
    );
    if (ok && mounted) {
      setState(() => _selectedIds = {});
    }
  }

  Future<void> _alignSelected(String mode) async {
    final objs = _selectedObjects.where((o) => !o.locked).toList();
    if (objs.length < 2) return;
    final ops = <Map<String, dynamic>>[];
    if (mode == 'left') {
      final target = objs.map((o) => o.x - o.width / 2).reduce(math.min);
      for (final o in objs) {
        ops.add({
          'op': 'update',
          'objectId': o.id,
          'patch': {'x': (target + o.width / 2 * 1.0)},
        });
      }
    } else if (mode == 'right') {
      final target = objs.map((o) => o.x + o.width / 2).reduce(math.max);
      for (final o in objs) {
        ops.add({
          'op': 'update',
          'objectId': o.id,
          'patch': {'x': (target - o.width / 2)},
        });
      }
    } else if (mode == 'hcenter') {
      final target = objs.map((o) => o.x).reduce((a, b) => a + b) / objs.length;
      for (final o in objs) {
        ops.add({
          'op': 'update',
          'objectId': o.id,
          'patch': {'x': target},
        });
      }
    } else if (mode == 'top') {
      final target = objs.map((o) => o.y - o.depth / 2).reduce(math.min);
      for (final o in objs) {
        ops.add({
          'op': 'update',
          'objectId': o.id,
          'patch': {'y': (target + o.depth / 2)},
        });
      }
    } else if (mode == 'vcenter') {
      final target = objs.map((o) => o.y).reduce((a, b) => a + b) / objs.length;
      for (final o in objs) {
        ops.add({
          'op': 'update',
          'objectId': o.id,
          'patch': {'y': target},
        });
      }
    }
    if (ops.isEmpty) return;
    await _applyOperations(
      ops,
      backup: _current,
      label: 'Aligned ${objs.length} objects ($mode)',
    );
  }

  Future<void> _distributeSelected(bool horizontal) async {
    final objs = _selectedObjects.where((o) => !o.locked).toList();
    if (objs.length < 3) {
      _showMessage('Select at least 3 unlocked objects to distribute.');
      return;
    }
    objs.sort((a, b) => horizontal ? a.x.compareTo(b.x) : a.y.compareTo(b.y));
    final first = horizontal ? objs.first.x : objs.first.y;
    final last = horizontal ? objs.last.x : objs.last.y;
    final step = (last - first) / (objs.length - 1);
    final ops = <Map<String, dynamic>>[];
    for (var i = 1; i < objs.length - 1; i++) {
      final value = first + step * i;
      ops.add({
        'op': 'update',
        'objectId': objs[i].id,
        'patch': {horizontal ? 'x' : 'y': value},
      });
    }
    await _applyOperations(
      ops,
      backup: _current,
      label:
          'Distributed ${objs.length} objects ${horizontal ? 'horizontally' : 'vertically'}',
    );
  }

  void _copySelected() {
    if (_selectedIds.isEmpty) return;
    _clipboardIds = _selectedIds.toList();
    _showMessage(
      'Copied ${_clipboardIds.length} object(s). Paste to duplicate.',
    );
  }

  Future<void> _pasteClipboard() async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return;
    final ids = _clipboardIds
        .where((id) => plan.objects.any((o) => o.id == id))
        .toList();
    if (ids.isEmpty) {
      _showMessage('Nothing to paste. Select object(s) and copy first.');
      return;
    }
    const offset = 0.5;
    final oldIds = plan.objects.map((o) => o.id).toSet();
    final before = plan;
    final ok = await _applyOperations(
      [
        for (final id in ids)
          {
            'op': 'duplicate',
            'objectId': id,
            'offsetX': offset,
            'offsetY': offset,
          },
      ],
      backup: before,
      label: 'Pasted ${ids.length} object${ids.length == 1 ? '' : 's'}',
    );
    if (ok && mounted && _current != null) {
      final created = _current!.objects
          .where((o) => !oldIds.contains(o.id))
          .map((o) => o.id)
          .toList();
      if (created.isNotEmpty) {
        setState(() {
          _selectedIds = created.toSet();
          _clipboardIds = created;
        });
      }
    }
  }

  Future<void> _selectAllVisible() async {
    final plan = _current;
    if (plan == null || _saving) return;
    setState(() {
      _selectedIds = plan.objects
          .where((o) => !_hiddenLayers.contains(o.layer))
          .map((o) => o.id)
          .toSet();
    });
  }

  bool _typingInField() {
    final ctx = FocusManager.instance.primaryFocus?.context;
    if (ctx == null) return false;
    if (ctx.widget is EditableText) return true;
    return ctx.findAncestorWidgetOfExactType<EditableText>() != null;
  }

  KeyEventResult _onKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent) return KeyEventResult.ignored;
    if (_typingInField()) return KeyEventResult.ignored;
    final kb = HardwareKeyboard.instance;
    final ctrl = kb.isControlPressed || kb.isMetaPressed;
    final key = event.logicalKey;
    if (ctrl && key == LogicalKeyboardKey.keyZ) {
      if (kb.isShiftPressed) {
        _redo();
      } else {
        _undo();
      }
      return KeyEventResult.handled;
    }
    if (ctrl && key == LogicalKeyboardKey.keyY) {
      _redo();
      return KeyEventResult.handled;
    }
    if (ctrl && key == LogicalKeyboardKey.keyC) {
      _copySelected();
      return KeyEventResult.handled;
    }
    if (ctrl && key == LogicalKeyboardKey.keyV) {
      _pasteClipboard();
      return KeyEventResult.handled;
    }
    if (ctrl && key == LogicalKeyboardKey.keyA) {
      _selectAllVisible();
      return KeyEventResult.handled;
    }
    if (key == LogicalKeyboardKey.delete ||
        key == LogicalKeyboardKey.backspace) {
      if (_selectedIds.isNotEmpty) {
        _deleteSelected();
        return KeyEventResult.handled;
      }
    }
    if (key == LogicalKeyboardKey.escape) {
      if (_selectedIds.isNotEmpty) {
        setState(() => _selectedIds = {});
      }
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  bool _overlaps(
    double x,
    double y,
    double w,
    double d,
    DesignPlanModel plan, {
    List<Rect> extraRects = const [],
  }) {
    final left = x - w / 2;
    final right = x + w / 2;
    final top = y - d / 2;
    final bottom = y + d / 2;
    const eps = 0.001;
    bool hit(double ox, double oy, double ow, double od) =>
        left < ox + ow - eps &&
        right > ox + eps &&
        top < oy + od - eps &&
        bottom > oy + eps;

    for (final o in plan.objects) {
      if (hit(o.x - o.width / 2, o.y - o.depth / 2, o.width, o.depth))
        return true;
    }
    for (final a in plan.aisles) {
      if (hit(a.x, a.y, a.width, a.depth)) return true;
    }
    for (final e in plan.exits) {
      if (hit(
        e.clearance.x,
        e.clearance.y,
        e.clearance.width,
        e.clearance.depth,
      ))
        return true;
    }
    for (final r in extraRects) {
      if (hit(r.left, r.top, r.width, r.height)) return true;
    }
    return false;
  }

  Offset _findFreeSpot(
    double w,
    double d,
    DesignPlanModel plan, {
    List<Rect> extraRects = const [],
  }) {
    final minX = w / 2 + 0.25;
    final maxX = plan.widthM - w / 2 - 0.25;
    final minY = d / 2 + 0.25;
    final maxY = plan.lengthM - d / 2 - 0.25;
    if (minX <= maxX && minY <= maxY) {
      for (double y = minY; y <= maxY + 0.001; y += 0.25) {
        for (double x = minX; x <= maxX + 0.001; x += 0.25) {
          if (!_overlaps(x, y, w, d, plan, extraRects: extraRects)) {
            return Offset(x, y);
          }
        }
      }
    }
    return Offset(plan.widthM / 2, plan.lengthM / 2);
  }

  Future<void> _addKit(DesignKitModel kit) async {
    final plan = _current;
    if (plan == null || _saving) {
      _showMessage('Create or open a plan first.');
      return;
    }
    if (kit.totalUnits > 60) {
      _showMessage(
        'This kit has ${kit.totalUnits} individual units. Split it into smaller kits (max 60 units per add).',
      );
      return;
    }
    for (final line in kit.items) {
      if (line.footprintWidthM == null ||
          line.footprintDepthM == null ||
          line.footprintWidthM! <= 0 ||
          line.footprintDepthM! <= 0) {
        _showMessage(
          'Kit "${kit.name}" has an item with missing dimensions. Fix it in Admin → Equipment.',
        );
        return;
      }
    }
    final oldIds = plan.objects.map((o) => o.id).toSet();
    final extraRects = <Rect>[];
    final ops = <Map<String, dynamic>>[];
    for (final line in kit.items) {
      final w = line.footprintWidthM!;
      final d = line.footprintDepthM!;
      for (var i = 0; i < line.quantity; i++) {
        final spot = _findFreeSpot(w, d, plan, extraRects: extraRects);
        extraRects.add(Rect.fromCenter(center: spot, width: w, height: d));
        ops.add({
          'op': 'add',
          'object': {
            'type': line.category ?? 'equipment',
            'label': line.name ?? kit.name,
            'x': spot.dx,
            'y': spot.dy,
            'width': w,
            'depth': d,
            'heightM': line.heightM,
            'equipmentId': line.equipmentId,
            'metadata': {
              'kitId': kit.kitId,
              'kitName': kit.name,
              'kitItem': line.equipmentId,
              'source': 'kit',
            },
          },
        });
      }
    }
    if (ops.isEmpty) return;
    final ok = await _applyOperations(
      ops,
      backup: plan,
      label: 'Added kit ${kit.name}',
    );
    if (ok && mounted && _current != null) {
      final added = _current!.objects
          .where((o) => !oldIds.contains(o.id))
          .map((o) => o.id)
          .toSet();
      setState(() {
        _selectedIds = added;
      });
      _showMessage(
        'Added ${kit.name} (${kit.totalUnits} items). Drag to arrange; checks show any conflicts.',
      );
    }
  }

  Future<void> _addEquipment(EquipmentItemModel item) async {
    final plan = _current;
    if (plan == null || _saving) {
      _showMessage('Generate or open a plan first.');
      return;
    }
    final spot = _findFreeSpot(
      item.footprintWidthM,
      item.footprintDepthM,
      plan,
    );
    final oldIds = plan.objects.map((o) => o.id).toSet();
    final ok = await _applyOperations(
      [
        {
          'op': 'add',
          'object': {
            'type': item.category,
            'label': item.name,
            'x': spot.dx,
            'y': spot.dy,
            'width': item.footprintWidthM,
            'depth': item.footprintDepthM,
            'heightM': item.heightM,
            'equipmentId': item.equipmentId,
          },
        },
      ],
      backup: plan,
      label: 'Added ${item.name}',
    );
    if (ok && mounted && _current != null && _current!.objects.isNotEmpty) {
      final addedIds = _current!.objects
          .where((o) => !oldIds.contains(o.id))
          .map((o) => o.id)
          .toSet();
      setState(() {
        _selectedIds = addedIds.isNotEmpty
            ? addedIds
            : {_current!.objects.last.id};
      });
      _showMessage(
        'Added "${item.name}" using verified catalog dimensions and price.',
      );
    }
  }

  Future<void> _deleteCurrentPlan() async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return;
    final confirmed = await _confirm(
      'Delete this saved plan?',
      'This removes "${plan.eventTitle ?? '${plan.eventTypeLabel} plan'}" and its revision history from your account. This cannot be undone.',
      confirmLabel: 'Delete plan',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await _api.delete(plan.designId);
      if (!mounted) return;
      setState(() {
        _designs = _designs.where((d) => d.designId != plan.designId).toList();
        _current = _designs.isNotEmpty ? _designs.first : null;
        _selectedIds = {};
        _undoStack.clear();
        _redoStack.clear();
        _history = [];
        _currentEntryId = null;
      });
      _showMessage('Plan deleted.');
    } catch (e) {
      _showMessage(e.toString());
    }
  }

  Future<void> _download(String format) async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return;
    try {
      final file = await _api.export(plan.designId, format);
      if (!mounted) return;
      final isText = format == 'svg' || format == 'json' || format == 'dxf';
      final label = switch (format) {
        'svg' => '2D plan SVG',
        'png' => '2D plan PNG image',
        'pdf' => 'PDF plan pack',
        'dxf' => 'DXF CAD drawing',
        'svg3d' => '3D snapshot SVG',
        'glb' => '3D model GLB',
        'scene3d' || 'json' => '3D scene JSON',
        _ => 'Plan export',
      };
      await ArtifactActionService.downloadTextOrBytes(
        context,
        bytes: file.bytes,
        fileName: file.fileName,
        mimeType: file.mimeType,
        clipboardFallbackText: isText ? file.text : null,
        label: label,
      );
    } catch (e) {
      _showMessage(e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Focus(
      autofocus: true,
      onKeyEvent: _onKeyEvent,
      child: Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppBar(
          backgroundColor: AppColors.background,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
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
          title: const Row(
            children: [
              Icon(
                Icons.architecture_rounded,
                size: 19,
                color: AppColors.primary,
              ),
              SizedBox(width: 9),
              Flexible(
                child: Text(
                  '2D Space Planner',
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          actions: [
            if (_current != null) ...[
              IconButton(
                tooltip: 'Undo (Ctrl+Z)',
                onPressed: _undoStack.isEmpty || _saving ? null : _undo,
                icon: Icon(
                  Icons.undo_rounded,
                  size: 20,
                  color: _undoStack.isEmpty || _saving
                      ? AppColors.textSecondary.withValues(alpha: 0.4)
                      : AppColors.textPrimary,
                ),
              ),
              IconButton(
                tooltip: 'Redo (Ctrl+Shift+Z)',
                onPressed: _redoStack.isEmpty || _saving ? null : _redo,
                icon: Icon(
                  Icons.redo_rounded,
                  size: 20,
                  color: _redoStack.isEmpty || _saving
                      ? AppColors.textSecondary.withValues(alpha: 0.4)
                      : AppColors.textPrimary,
                ),
              ),
              PopupMenuButton<String>(
                tooltip: 'Export exact renders',
                color: AppColors.surfaceLighter,
                icon: const Icon(
                  Icons.download_rounded,
                  color: AppColors.textPrimary,
                  size: 21,
                ),
                onSelected: _download,
                itemBuilder: (_) => const [
                  PopupMenuItem(
                    value: 'png',
                    child: Text(
                      'Download 2D plan image (PNG)',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'pdf',
                    child: Text(
                      'Download plan pack (PDF)',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'dxf',
                    child: Text(
                      'Download CAD drawing (DXF)',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'svg',
                    child: Text(
                      'Download 2D plan (SVG)',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'svg3d',
                    child: Text(
                      'Download 3D snapshot (SVG)',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'glb',
                    child: Text(
                      'Download 3D model (GLB)',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'scene3d',
                    child: Text(
                      'Download 3D scene (JSON)',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
              IconButton(
                tooltip: 'Delete saved plan',
                onPressed: _saving ? null : _deleteCurrentPlan,
                icon: const Icon(
                  Icons.delete_outline_rounded,
                  color: AppColors.error,
                  size: 20,
                ),
              ),
            ],
            IconButton(
              tooltip: 'New plan',
              onPressed: _saving ? null : _newPlan,
              icon: const Icon(
                Icons.add_circle_outline_rounded,
                color: AppColors.primary,
                size: 21,
              ),
            ),
            const SizedBox(width: 6),
          ],
        ),
        body: _buildBody(),
      ),
    );
  }

  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_loadError != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.cloud_off_rounded,
                size: 36,
                color: AppColors.textSecondary,
              ),
              const SizedBox(height: 12),
              Text(
                _loadError!,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 13.5,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 14),
              OutlinedButton.icon(
                onPressed: _bootstrap,
                icon: const Icon(Icons.refresh_rounded, size: 17),
                label: const Text('Try again'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.textPrimary,
                  side: const BorderSide(color: AppColors.glassBorder),
                  minimumSize: const Size(0, 44),
                ),
              ),
            ],
          ),
        ),
      );
    }
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 1120;
        if (wide) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                width: 318,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(16, 14, 8, 22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _buildSetupPanel(),
                      const SizedBox(height: 12),
                      _buildSavedPanel(),
                      const SizedBox(height: 12),
                      _buildEquipmentPanel(),
                    ],
                  ),
                ),
              ),
              Expanded(child: _buildCenter()),
              SizedBox(
                width: 310,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(8, 10, 16, 22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _buildLayerPanel(),
                      const SizedBox(height: 12),
                      _buildSelectedPanel(),
                      const SizedBox(height: 12),
                      _buildValidationPanel(),
                      const SizedBox(height: 12),
                      _buildBomPanel(),
                      const SizedBox(height: 12),
                      _buildCritiquePanel(),
                      const SizedBox(height: 12),
                      _buildHistoryPanel(),
                    ],
                  ),
                ),
              ),
            ],
          );
        }
        return SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(14, 8, 14, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_current != null) ...[
                _buildCurrentToolbar(),
                const SizedBox(height: 8),
                SizedBox(height: 370, child: _buildCanvasCard()),
                const SizedBox(height: 12),
                _buildLayerPanel(),
                const SizedBox(height: 12),
                _buildSelectedPanel(),
                const SizedBox(height: 12),
                _buildValidationPanel(),
                const SizedBox(height: 12),
                _buildBomPanel(),
                const SizedBox(height: 12),
                _buildCritiquePanel(),
                const SizedBox(height: 12),
                _buildHistoryPanel(),
                const SizedBox(height: 14),
              ] else ...[
                _buildEmptyCanvas(),
                const SizedBox(height: 14),
              ],
              _buildSetupPanel(),
              const SizedBox(height: 12),
              _buildSavedPanel(),
              const SizedBox(height: 12),
              _buildEquipmentPanel(),
            ],
          ),
        );
      },
    );
  }

  Widget _panel({required Widget child, EdgeInsetsGeometry? padding}) {
    return Container(
      padding: padding ?? const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: child,
    );
  }

  InputDecoration _fieldDec(String label, {String? hint}) {
    return InputDecoration(
      labelText: label,
      hintText: hint,
      labelStyle: const TextStyle(
        color: AppColors.textSecondary,
        fontSize: 12.5,
      ),
      hintStyle: TextStyle(
        color: AppColors.textSecondary.withValues(alpha: 0.55),
        fontSize: 12,
      ),
      filled: true,
      fillColor: AppColors.surfaceLighter.withValues(alpha: 0.55),
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 11, vertical: 11),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(9),
        borderSide: const BorderSide(color: AppColors.glassBorder),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(9),
        borderSide: const BorderSide(color: AppColors.glassBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(9),
        borderSide: BorderSide(color: AppColors.primary.withValues(alpha: 0.7)),
      ),
    );
  }

  Widget _spaceModeOption({
    required IconData icon,
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(9),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 9),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primary.withValues(alpha: 0.12)
              : AppColors.surfaceLighter.withValues(alpha: 0.35),
          borderRadius: BorderRadius.circular(9),
          border: Border.all(
            color: selected
                ? AppColors.primary.withValues(alpha: 0.65)
                : AppColors.glassBorder,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 15,
              color: selected ? AppColors.primary : AppColors.textSecondary,
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: selected
                      ? AppColors.textPrimary
                      : AppColors.textSecondary,
                  fontSize: 12,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSetupPanel() {
    final eventValue = _events.any((e) => e.eventId == _selectedEventId)
        ? _selectedEventId
        : '';
    final venueValue = _venues.any((v) => v.venueId == _selectedVenueId)
        ? _selectedVenueId
        : '';
    final selectedVenue = venueValue.isEmpty
        ? null
        : _venues.firstWhere((v) => v.venueId == venueValue);
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(Icons.tune_rounded, size: 17, color: AppColors.primary),
              SizedBox(width: 7),
              Text(
                'Set up a space plan',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 5),
          const Text(
            'Only real room dimensions and verified equipment are used. Geometry is solved deterministically, then you can drag/edit it.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.8,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: eventValue,
            isExpanded: true,
            dropdownColor: AppColors.surface,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 12.5,
            ),
            decoration: _fieldDec('Load from saved event (optional)'),
            items: [
              const DropdownMenuItem(
                value: '',
                child: Text('No saved event', style: TextStyle(fontSize: 12.5)),
              ),
              for (final e in _events)
                DropdownMenuItem(
                  value: e.eventId,
                  child: Text(
                    '${e.title}${e.guestCount != null ? ' · ${e.guestCount} guests' : ''}',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12.5),
                  ),
                ),
            ],
            onChanged: _saving ? null : _selectEvent,
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            value: venueValue,
            isExpanded: true,
            dropdownColor: AppColors.surface,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 12.5,
            ),
            decoration: _fieldDec('Use venue spatial profile (optional)'),
            items: [
              const DropdownMenuItem(
                value: '',
                child: Text(
                  'Manual room dimensions',
                  style: TextStyle(fontSize: 12.5),
                ),
              ),
              for (final v in _venues)
                DropdownMenuItem(
                  value: v.venueId,
                  child: Text(
                    '${v.name} · ${_fmt(v.lengthM)}×${_fmt(v.widthM)}m${v.openSky ? ' · open ground' : ''}',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12.5),
                  ),
                ),
            ],
            onChanged: _saving ? null : _selectVenue,
          ),
          if (selectedVenue != null) ...[
            const SizedBox(height: 5),
            Text(
              '${selectedVenue.name}: ${_fmt(selectedVenue.lengthM)}m × ${_fmt(selectedVenue.widthM)}m loaded from venue profile${selectedVenue.source != null ? ' (${selectedVenue.source})' : ''}. You can still adjust dimensions before generating.',
              style: const TextStyle(
                color: AppColors.success,
                fontSize: 10.9,
                height: 1.35,
              ),
            ),
          ],
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            value: _eventType,
            isExpanded: true,
            dropdownColor: AppColors.surface,
            style: const TextStyle(color: AppColors.textPrimary, fontSize: 13),
            decoration: _fieldDec('Event type'),
            items: const [
              DropdownMenuItem(value: 'wedding', child: Text('Wedding')),
              DropdownMenuItem(
                value: 'corporate_conference',
                child: Text('Corporate conference'),
              ),
              DropdownMenuItem(
                value: 'birthday',
                child: Text('Birthday / private party'),
              ),
            ],
            onChanged: (v) => setState(() {
              _eventType = v ?? 'wedding';
              if (_layoutMode != 'auto') {
                _layoutMode = _eventType == 'corporate_conference'
                    ? 'theatre'
                    : 'banquet';
              }
            }),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _titleCtrl,
            style: const TextStyle(color: AppColors.textPrimary, fontSize: 13),
            decoration: _fieldDec(
              'Event title (optional)',
              hint: 'e.g. Riya & Kabir Wedding',
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _guestCtrl,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _fieldDec('Guests'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: DropdownButtonFormField<String>(
                  value: _layoutMode,
                  isExpanded: true,
                  dropdownColor: AppColors.surface,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.5,
                  ),
                  decoration: _fieldDec('Layout'),
                  items: const [
                    DropdownMenuItem(value: 'auto', child: Text('Auto')),
                    DropdownMenuItem(value: 'banquet', child: Text('Banquet')),
                    DropdownMenuItem(value: 'theatre', child: Text('Theatre')),
                    DropdownMenuItem(value: 'cabaret', child: Text('Cabaret')),
                    DropdownMenuItem(
                      value: 'classroom',
                      child: Text('Classroom'),
                    ),
                    DropdownMenuItem(
                      value: 'cocktail',
                      child: Text('Cocktail standing'),
                    ),
                    DropdownMenuItem(
                      value: 'exhibition',
                      child: Text('Exhibition / expo'),
                    ),
                  ],
                  onChanged: (v) => setState(() => _layoutMode = v ?? 'auto'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _spaceModeOption(
                  icon: Icons.home_work_outlined,
                  label: 'Indoor venue',
                  selected: !_openSky,
                  onTap: () => setState(() => _openSky = false),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _spaceModeOption(
                  icon: Icons.wb_sunny_outlined,
                  label: 'Open ground',
                  selected: _openSky,
                  onTap: () => setState(() => _openSky = true),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _lengthCtrl,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _fieldDec('Length (m)', hint: 'e.g. 24'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _widthCtrl,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _fieldDec('Width (m)', hint: 'e.g. 20'),
                ),
              ),
              if (!_openSky) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _ceilingCtrl,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                    decoration: _fieldDec('Ceiling (m)'),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Rectangle room'),
                selected: _roomShape == 'rect',
                onSelected: (_) => setState(() => _roomShape = 'rect'),
                selectedColor: AppColors.primary,
                backgroundColor: AppColors.surface,
                labelStyle: TextStyle(
                  color: _roomShape == 'rect'
                      ? Colors.black
                      : AppColors.textPrimary,
                  fontSize: 12,
                ),
              ),
              ChoiceChip(
                label: const Text('L-shaped room'),
                selected: _roomShape == 'l_shape',
                onSelected: (_) => setState(() => _roomShape = 'l_shape'),
                selectedColor: AppColors.primary,
                backgroundColor: AppColors.surface,
                labelStyle: TextStyle(
                  color: _roomShape == 'l_shape'
                      ? Colors.black
                      : AppColors.textPrimary,
                  fontSize: 12,
                ),
              ),
            ],
          ),
          if (_roomShape == 'l_shape') ...[
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _notchWidthCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                    decoration: _fieldDec('Notch width (m)'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _notchDepthCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                    decoration: _fieldDec('Notch depth (m)'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            const Text(
              'The notch is cut from the north-east corner. Items start in the main rectangle; drag them if needed.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.5,
                height: 1.35,
              ),
            ),
          ],
          if (_openSky) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: AppColors.success.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(9),
                border: Border.all(
                  color: AppColors.success.withValues(alpha: 0.3),
                ),
              ),
              child: const Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.wb_sunny_outlined,
                    size: 15,
                    color: AppColors.success,
                  ),
                  SizedBox(width: 7),
                  Expanded(
                    child: Text(
                      'Open ground — no ceiling limit. Height is not roof-constrained; ground support, anchoring and weather safety still need professional verification.',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.2,
                        height: 1.4,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Room photos (own room, optional 2-4)',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
              TextButton.icon(
                key: const Key('design_room_photos_btn'),
                onPressed: _generating || _saving ? null : _pickRoomPhotos,
                icon: const Icon(
                  Icons.add_a_photo_outlined,
                  size: 16,
                  color: AppColors.primary,
                ),
                label: const Text(
                  'Add photos',
                  style: TextStyle(color: AppColors.textPrimary, fontSize: 12),
                ),
              ),
            ],
          ),
          const Text(
            'Enter length, width and height first. 2-4 photos prepare a draft estimate; you confirm the dimensions before the plan is generated.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11,
              height: 1.35,
            ),
          ),
          if (_roomPhotos.isNotEmpty) ...[
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (var i = 0; i < _roomPhotos.length; i++)
                  InputChip(
                    avatar: const Icon(
                      Icons.image_outlined,
                      size: 15,
                      color: AppColors.primary,
                    ),
                    label: Text(
                      _roomPhotos[i].name.length > 22
                          ? '${_roomPhotos[i].name.substring(0, 22)}...'
                          : _roomPhotos[i].name,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 11,
                      ),
                    ),
                    deleteIcon: const Icon(
                      Icons.close,
                      size: 14,
                      color: AppColors.textSecondary,
                    ),
                    onDeleted: () =>
                        setState(() => _roomPhotos.removeAt(i)),
                    backgroundColor: AppColors.surface,
                    side: const BorderSide(color: AppColors.glassBorder),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 12),
          ElevatedButton.icon(
            onPressed: _generating || _saving ? null : _generate,
            icon: _generating
                ? const SizedBox(
                    width: 15,
                    height: 15,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.black,
                    ),
                  )
                : const Icon(
                    Icons.auto_awesome_rounded,
                    size: 17,
                    color: Colors.black,
                  ),
            label: Text(
              _generating ? 'Generating plan…' : 'Generate new 2D plan',
              style: const TextStyle(
                color: Colors.black,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(double.infinity, 44),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            'Stage, seating, aisles, exits, capacity and BOM are calculated from geometry. Output always stays marked preliminary.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11,
              height: 1.35,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSavedPanel() {
    return _panel(
      padding: const EdgeInsets.fromLTRB(14, 12, 10, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(
                Icons.folder_open_rounded,
                size: 16,
                color: AppColors.info,
              ),
              const SizedBox(width: 7),
              const Expanded(
                child: Text(
                  'Saved space plans',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Text(
                '${_designs.length}',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (_designs.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 6),
              child: Text(
                'No saved plans yet. Generate one above.',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
              ),
            )
          else
            ..._designs.take(12).map((d) {
              final selected = d.designId == _current?.designId;
              return Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: InkWell(
                  onTap: _saving ? null : () => _openDesign(d),
                  borderRadius: BorderRadius.circular(9),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: selected
                          ? AppColors.primary.withValues(alpha: 0.10)
                          : AppColors.surfaceLighter.withValues(alpha: 0.35),
                      borderRadius: BorderRadius.circular(9),
                      border: Border.all(
                        color: selected
                            ? AppColors.primary.withValues(alpha: 0.55)
                            : AppColors.glassBorder,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          d.layoutMode == 'theatre'
                              ? Icons.event_seat_outlined
                              : Icons.table_restaurant_outlined,
                          size: 16,
                          color: selected
                              ? AppColors.primary
                              : AppColors.textSecondary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                d.eventTitle?.isNotEmpty == true
                                    ? d.eventTitle!
                                    : '${d.eventTypeLabel} plan',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 12.5,
                                  fontWeight: selected
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                'v${d.version} · ${_layoutLabel(d.layoutMode)} · ${d.guestCount} guests · ${d.widthM.toStringAsFixed(0)}×${d.lengthM.toStringAsFixed(0)}m',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 10.8,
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
            }),
        ],
      ),
    );
  }

  Widget _buildEquipmentPanel() {
    return _panel(
      padding: const EdgeInsets.fromLTRB(14, 12, 10, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(
                Icons.inventory_2_outlined,
                size: 16,
                color: AppColors.success,
              ),
              SizedBox(width: 7),
              Expanded(
                child: Text(
                  'Verified equipment library',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          const Text(
            'Admin-managed tools with real dimensions and prices. Add any item, then drag it into place.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.5,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 9),
          if (_kits.isNotEmpty) ...[
            const Row(
              children: [
                Icon(Icons.redeem_outlined, size: 15, color: AppColors.primary),
                SizedBox(width: 7),
                Text(
                  'Kits & packages',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 5),
            const Text(
              'Add a whole bundle in one action. Units auto-place into free floor space; drag to rearrange.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11,
                height: 1.35,
              ),
            ),
            const SizedBox(height: 7),
            ..._kits.map((kit) {
              final summary = kit.items
                  .map((i) => '${i.quantity}× ${i.name ?? i.equipmentId}')
                  .join(', ');
              return Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Container(
                  padding: const EdgeInsets.fromLTRB(10, 8, 4, 8),
                  decoration: BoxDecoration(
                    color: AppColors.primary.withValues(alpha: 0.06),
                    borderRadius: BorderRadius.circular(9),
                    border: Border.all(
                      color: AppColors.primary.withValues(alpha: 0.25),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              kit.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 12.2,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              summary,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 10.5,
                                height: 1.3,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              kit.totalPricePaise != null
                                  ? _inr.format(kit.totalPricePaise! / 100)
                                  : kit.hasUnpricedItems
                                  ? 'Some items unpriced'
                                  : 'Price not set',
                              style: TextStyle(
                                color: kit.totalPricePaise != null
                                    ? AppColors.textPrimary
                                    : AppColors.warning,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: _current == null
                            ? 'Open a plan first'
                            : 'Add kit to plan',
                        onPressed: _current == null || _saving
                            ? null
                            : () => _addKit(kit),
                        icon: Icon(
                          Icons.add_circle_outline_rounded,
                          size: 19,
                          color: _current == null || _saving
                              ? AppColors.textSecondary.withValues(alpha: 0.35)
                              : AppColors.primary,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
            const Divider(color: AppColors.glassBorder, height: 16),
          ],
          if (_equipment.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 4),
              child: Text(
                'No planner-ready equipment yet. Add and verify items in Admin → Catalog & KYC → Equipment & Kits.',
                style: TextStyle(
                  color: AppColors.warning,
                  fontSize: 12,
                  height: 1.4,
                ),
              ),
            )
          else
            ..._equipment.map((eq) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Container(
                  padding: const EdgeInsets.fromLTRB(10, 8, 4, 8),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceLighter.withValues(alpha: 0.35),
                    borderRadius: BorderRadius.circular(9),
                    border: Border.all(color: AppColors.glassBorder),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              eq.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 12.2,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '${_fmt(eq.footprintWidthM)}×${_fmt(eq.footprintDepthM)}×${_fmt(eq.heightM)}m · ${eq.categoryLabel} · ${eq.unitPriceInr == null ? 'not priced' : _inr.format(eq.unitPriceInr)}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 10.7,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: _current == null
                            ? 'Open a plan first'
                            : 'Add to plan',
                        onPressed: _current == null || _saving
                            ? null
                            : () => _addEquipment(eq),
                        icon: Icon(
                          Icons.add_circle_outline_rounded,
                          size: 19,
                          color: _current == null || _saving
                              ? AppColors.textSecondary.withValues(alpha: 0.35)
                              : AppColors.primary,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildEmptyCanvas() {
    return _panel(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 34),
      child: Column(
        children: [
          Container(
            width: 58,
            height: 58,
            decoration: BoxDecoration(
              color: AppColors.primary.withValues(alpha: 0.10),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(
              Icons.architecture_rounded,
              size: 30,
              color: AppColors.primary,
            ),
          ),
          const SizedBox(height: 14),
          const Text(
            'No space plan open',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'Enter your event type, guest count and room dimensions to generate an editable 2D floorplan with stage, seating, aisles, exits and BOM.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCurrentToolbar() {
    final plan = _current!;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Wrap(
        spacing: 8,
        runSpacing: 6,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(
            plan.eventTitle?.isNotEmpty == true
                ? plan.eventTitle!
                : '${plan.eventTypeLabel} plan',
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 14,
              fontWeight: FontWeight.w700,
            ),
          ),
          _tagChip(plan.eventTypeLabel, AppColors.info),
          _tagChip(_layoutLabel(plan.layoutMode), AppColors.info),
          _tagChip(
            plan.openSky
                ? 'Open ground · no ceiling limit'
                : 'Ceiling ${_fmt(plan.ceilingHeightM ?? 3.5)}m',
            plan.openSky ? AppColors.success : AppColors.textSecondary,
          ),
          _tagChip(
            'v${plan.version} / r${plan.revision}',
            AppColors.textSecondary,
          ),
          if (_selectedIds.isNotEmpty)
            _tagChip('${_selectedIds.length} selected', AppColors.primary),
          if (_saving) ...[
            const SizedBox(
              width: 13,
              height: 13,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: AppColors.primary,
              ),
            ),
            const Text(
              'Saving…',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 11.5),
            ),
          ] else if (plan.downstreamStale) ...[
            _tagChip('Downstream needs review', AppColors.warning),
          ] else ...[
            _tagChip('Saved', AppColors.success),
          ],
        ],
      ),
    );
  }

  Widget _tagChip(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 10.5,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  Widget _buildCanvasCard() {
    final plan = _current;
    if (plan == null) return _buildEmptyCanvas();
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF0F1014),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.glassBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(10, 6, 8, 6),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
            ),
            child: Row(
              children: [
                Icon(
                  _show3d
                      ? Icons.view_in_ar_outlined
                      : Icons.edit_location_alt_outlined,
                  size: 15,
                  color: AppColors.primary,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    _show3d ? '3D Preview' : '2D Edit',
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                _canvasModeButton(
                  label: '2D Edit',
                  icon: Icons.edit_location_alt_outlined,
                  active: !_show3d,
                  onTap: () => setState(() => _show3d = false),
                ),
                const SizedBox(width: 6),
                _canvasModeButton(
                  label: '3D Preview',
                  icon: Icons.view_in_ar_outlined,
                  active: _show3d,
                  onTap: () => setState(() => _show3d = true),
                ),
              ],
            ),
          ),
          Expanded(
            child: _show3d
                ? Design3DViewer(plan: plan)
                : Focus(
                    focusNode: _canvasFocus,
                    onKeyEvent: _onKeyEvent,
                    child: Listener(
                      behavior: HitTestBehavior.translucent,
                      onPointerDown: (_) => _canvasFocus.requestFocus(),
                      child: DesignCanvas(
                        plan: plan,
                        selectedIds: _selectedIds,
                        enabled: !_saving,
                        showGrid: _showGrid,
                        showLabels: _showLabels,
                        showDimensions: _showDimensions,
                        snapToGrid: _snapToGrid,
                        hiddenLayers: _hiddenLayers,
                        onSelectionChanged: (ids) {
                          if (_saving) return;
                          setState(() => _selectedIds = ids);
                        },
                        onObjectsPreview: _onObjectsPreview,
                        onObjectsCommit: _onObjectsCommit,
                      ),
                    ),
                  ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(top: BorderSide(color: AppColors.glassBorder)),
            ),
            child: Row(
              children: [
                Icon(
                  _show3d
                      ? Icons.threed_rotation_rounded
                      : Icons.open_with_rounded,
                  size: 14,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    _show3d
                        ? 'Drag to orbit, scroll/pinch to zoom. Presets: Stage, Audience, Top. Edit geometry in 2D mode.'
                        : 'Drag to move (shift/ctrl tap = multi-select, drag empty floor = marquee). Corner handles resize; top handle rotates. Ctrl+C/V copies/pastes.',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 11.2,
                      height: 1.3,
                    ),
                  ),
                ),
                if (_saving)
                  const Padding(
                    padding: EdgeInsets.only(left: 8),
                    child: SizedBox(
                      width: 13,
                      height: 13,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _canvasModeButton({
    required String label,
    required IconData icon,
    required bool active,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(7),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
        decoration: BoxDecoration(
          color: active
              ? AppColors.primary.withValues(alpha: 0.15)
              : AppColors.surfaceLighter.withValues(alpha: 0.45),
          borderRadius: BorderRadius.circular(7),
          border: Border.all(
            color: active
                ? AppColors.primary.withValues(alpha: 0.55)
                : AppColors.glassBorder,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 13,
              color: active ? AppColors.primary : AppColors.textSecondary,
            ),
            const SizedBox(width: 4),
            Text(
              label,
              style: TextStyle(
                color: active ? AppColors.textPrimary : AppColors.textSecondary,
                fontSize: 11,
                fontWeight: active ? FontWeight.w700 : FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCenter() {
    if (_current == null) {
      return Padding(
        padding: const EdgeInsets.fromLTRB(4, 14, 6, 22),
        child: _buildEmptyCanvas(),
      );
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 14, 6, 22),
      child: Column(
        children: [
          _buildCurrentToolbar(),
          const SizedBox(height: 10),
          Expanded(child: _buildCanvasCard()),
        ],
      ),
    );
  }

  Widget _checkChip(String label, bool value, ValueChanged<bool> onChanged) {
    return InkWell(
      onTap: () => onChanged(!value),
      borderRadius: BorderRadius.circular(6),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              value
                  ? Icons.check_box_rounded
                  : Icons.check_box_outline_blank_rounded,
              size: 16,
              color: value ? AppColors.primary : AppColors.textSecondary,
            ),
            const SizedBox(width: 4),
            Text(
              label,
              style: TextStyle(
                color: value ? AppColors.textPrimary : AppColors.textSecondary,
                fontSize: 11.8,
                fontWeight: value ? FontWeight.w600 : FontWeight.w400,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLayerPanel() {
    final plan = _current;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(Icons.layers_outlined, size: 16, color: AppColors.info),
              SizedBox(width: 7),
              Text(
                'Layers & view',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (plan == null)
            const Text(
              'Open or generate a plan to toggle layers and view options.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.8,
                height: 1.4,
              ),
            )
          else ...[
            Wrap(
              spacing: 12,
              runSpacing: 0,
              children: [
                _checkChip(
                  'Grid',
                  _showGrid,
                  (v) => setState(() => _showGrid = v),
                ),
                _checkChip(
                  'Labels',
                  _showLabels,
                  (v) => setState(() => _showLabels = v),
                ),
                _checkChip(
                  'Dimensions',
                  _showDimensions,
                  (v) => setState(() => _showDimensions = v),
                ),
                _checkChip(
                  'Snap 0.25m',
                  _snapToGrid,
                  (v) => setState(() => _snapToGrid = v),
                ),
              ],
            ),
            const Divider(color: AppColors.glassBorder, height: 14),
            ...(() {
              const labels = <String, String>{
                'stage': 'Stage',
                'seating': 'Seating',
                'foh': 'FOH',
                'circulation': 'Circulation',
                'decor': 'Décor',
                'catering': 'Catering',
                'equipment': 'Equipment',
                'power': 'Power',
                'rigging': 'Rigging',
                'annotation': 'Annotation',
                'aisles': 'Aisles',
              };
              final counts = <String, int>{};
              for (final o in plan.objects) {
                counts[o.layer] = (counts[o.layer] ?? 0) + 1;
              }
              final layers = <String>[
                ...counts.keys,
                if (plan.aisles.isNotEmpty) 'aisles',
              ];
              return layers.map((layer) {
                final visible = !_hiddenLayers.contains(layer);
                final count = layer == 'aisles'
                    ? plan.aisles.length
                    : counts[layer] ?? 0;
                return InkWell(
                  onTap: _saving
                      ? null
                      : () => setState(() {
                          final next = {..._hiddenLayers};
                          if (visible) {
                            next.add(layer);
                            _selectedIds = _selectedIds
                                .where(
                                  (id) => plan.objects.every(
                                    (o) => o.id != id || o.layer != layer,
                                  ),
                                )
                                .toSet();
                          } else {
                            next.remove(layer);
                          }
                          _hiddenLayers
                            ..clear()
                            ..addAll(next);
                        }),
                  borderRadius: BorderRadius.circular(7),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      children: [
                        Icon(
                          visible
                              ? Icons.visibility_outlined
                              : Icons.visibility_off_outlined,
                          size: 15,
                          color: visible
                              ? AppColors.textPrimary
                              : AppColors.textSecondary.withValues(alpha: 0.5),
                        ),
                        const SizedBox(width: 7),
                        Expanded(
                          child: Text(
                            labels[layer] ?? layer,
                            style: TextStyle(
                              color: visible
                                  ? AppColors.textPrimary
                                  : AppColors.textSecondary.withValues(
                                      alpha: 0.6,
                                    ),
                              fontSize: 12,
                            ),
                          ),
                        ),
                        Text(
                          '$count',
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList();
            })(),
          ],
        ],
      ),
    );
  }

  Widget _buildCritiquePanel() {
    final plan = _current;
    final details = _planDetails;
    final critique = details?['critique'] is Map
        ? Map<String, dynamic>.from(details!['critique'] as Map)
        : null;
    final safety = details?['safety'] is Map
        ? Map<String, dynamic>.from(details!['safety'] as Map)
        : null;
    final runOfShow = details?['runOfShow'] is Map
        ? Map<String, dynamic>.from(details!['runOfShow'] as Map)
        : null;
    final stagePlot = details?['stagePlot'] is Map
        ? Map<String, dynamic>.from(details!['stagePlot'] as Map)
        : null;
    final segments = runOfShow?['segments'] is List
        ? (runOfShow!['segments'] as List)
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
        : <Map<String, dynamic>>[];
    final findings = safety?['findings'] is List
        ? (safety!['findings'] as List)
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
        : <Map<String, dynamic>>[];
    final zones = stagePlot?['zones'] is List
        ? stagePlot!['zones'] as List
        : const [];
    final improvements = critique?['improvements'] is List
        ? (critique!['improvements'] as List).map((e) => e.toString()).toList()
        : <String>[];

    String fmtMin(dynamic v) {
      final m = v is num ? v.round() : int.tryParse('$v') ?? 0;
      final sign = m < 0 ? '-' : '';
      final a = m.abs();
      return '$sign${a ~/ 60}:${(a % 60).toString().padLeft(2, '0')}';
    }

    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(
                Icons.movie_filter_outlined,
                size: 16,
                color: AppColors.primary,
              ),
              SizedBox(width: 7),
              Expanded(
                child: Text(
                  'Stage flow, safety & critique',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          if (plan == null)
            const Text(
              'Generate a plan to build the stage plot, Run-of-Show, safety screening and critique.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.8,
                height: 1.4,
              ),
            )
          else if (details == null)
            const Text(
              'Preparing stage plot and show flow…',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 11.8),
            )
          else ...[
            Wrap(
              spacing: 6,
              runSpacing: 5,
              children: [
                _tagChip(
                  'Critique ${critique?['score'] ?? '-'}/100 · ${critique?['grade'] ?? '-'}',
                  AppColors.info,
                ),
                _tagChip(
                  safety?['status'] == 'preliminary_pass'
                      ? 'Safety: preliminary pass'
                      : 'Safety: review required',
                  safety?['status'] == 'preliminary_pass'
                      ? AppColors.success
                      : AppColors.warning,
                ),
                _tagChip('${zones.length} stage zone(s)', AppColors.info),
                _tagChip('${segments.length} flow blocks', AppColors.info),
                if (safety?['estimatedMaxTravelDistanceM'] != null)
                  _tagChip(
                    'Far exit ≈ ${safety!['estimatedMaxTravelDistanceM']}m',
                    AppColors.textSecondary,
                  ),
              ],
            ),
            if (improvements.isNotEmpty) ...[
              const SizedBox(height: 8),
              const Text(
                'Critic suggestions',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11.2,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 3),
              ...improvements
                  .take(3)
                  .map(
                    (s) => Padding(
                      padding: const EdgeInsets.only(bottom: 3),
                      child: Text(
                        '• $s',
                        style: const TextStyle(
                          color: AppColors.warning,
                          fontSize: 11.2,
                          height: 1.35,
                        ),
                      ),
                    ),
                  ),
            ],
            if (segments.isNotEmpty) ...[
              const SizedBox(height: 8),
              const Text(
                'Run-of-Show (preliminary)',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11.2,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 4),
              ...segments
                  .take(6)
                  .map(
                    (seg) => Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            width: 66,
                            child: Text(
                              '${fmtMin(seg['startMin'])}–${fmtMin(seg['endMin'])}',
                              style: const TextStyle(
                                color: AppColors.info,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          Expanded(
                            child: Text(
                              '${seg['label']} · ${seg['zone']}',
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 11.3,
                                height: 1.3,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              if (segments.length > 6)
                Text(
                  '+ ${segments.length - 6} more blocks in the PDF plan pack',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 10.5,
                  ),
                ),
            ],
            if (findings.isNotEmpty) ...[
              const SizedBox(height: 8),
              const Text(
                'Safety findings',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11.2,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 3),
              ...findings.take(3).map((f) {
                final color = f['severity'] == 'error'
                    ? AppColors.error
                    : f['severity'] == 'warning'
                    ? AppColors.warning
                    : AppColors.info;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 3),
                  child: Text(
                    '• ${f['message']}',
                    style: TextStyle(
                      color: color,
                      fontSize: 11.1,
                      height: 1.35,
                    ),
                  ),
                );
              }),
            ],
            const SizedBox(height: 9),
            const Text(
              'Was this plan useful?',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.2,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 6),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                _miniAction(
                  icon: Icons.thumb_up_alt_outlined,
                  label: 'Accept',
                  color: AppColors.success,
                  onTap: _saving ? null : () => _sendFeedback('accepted'),
                ),
                _miniAction(
                  icon: Icons.edit_note_rounded,
                  label: 'Needs edits',
                  onTap: _saving ? null : () => _sendFeedback('edited'),
                ),
                _miniAction(
                  icon: Icons.thumb_down_alt_outlined,
                  label: 'Reject',
                  color: AppColors.error,
                  onTap: _saving ? null : () => _sendFeedback('rejected'),
                ),
                _miniAction(
                  icon: Icons.auto_awesome_rounded,
                  label: _aiReviewLoading ? 'Reviewing…' : 'AI review ideas',
                  color: AppColors.info,
                  onTap: _aiReviewLoading || _saving ? null : _generateAiReview,
                ),
                _miniAction(
                  icon: Icons.sync_rounded,
                  label: _syncBusy ? 'Queueing…' : 'Queue logistics & review',
                  color: AppColors.info,
                  onTap: _syncBusy || _saving ? null : _syncOperations,
                ),
                _miniAction(
                  icon: Icons.share_outlined,
                  label: 'Share & comments',
                  color: AppColors.info,
                  onTap: _saving ? null : _openShareDialog,
                ),
                if (_lastProcurementWorkflowId != null)
                  _miniAction(
                    icon: Icons.shopping_cart_checkout_rounded,
                    label: 'Open procurement draft',
                    color: AppColors.primary,
                    onTap: () => context.push(
                      '/procurement/${Uri.encodeComponent(_lastProcurementWorkflowId!)}',
                      extra: {
                        'eventName': _lastProcurementEventName,
                        'rfqBatchId': null,
                      },
                    ),
                  ),
              ],
            ),
            if (_aiReview != null) ...[
              const SizedBox(height: 9),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.info.withValues(alpha: 0.07),
                  borderRadius: BorderRadius.circular(9),
                  border: Border.all(
                    color: AppColors.info.withValues(alpha: 0.25),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          _aiReview!['mode'] == 'llm'
                              ? Icons.auto_awesome_rounded
                              : Icons.rule_rounded,
                          size: 14,
                          color: AppColors.info,
                        ),
                        const SizedBox(width: 5),
                        Expanded(
                          child: Text(
                            _aiReview!['mode'] == 'llm'
                                ? 'Design Director suggestions'
                                : 'Deterministic review (LLM unavailable)',
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    ..._aiReviewList('themeIdeas', 'Theme ideas'),
                    ..._aiReviewList('layoutSuggestions', 'Layout suggestions'),
                    ..._aiReviewList('riskNotes', 'Risk notes'),
                    const SizedBox(height: 3),
                    const Text(
                      'Suggestions only — geometry, BOM and safety checks remain deterministic.',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 10.2,
                        height: 1.3,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }

  List<Widget> _aiReviewList(String key, String title) {
    final raw = _aiReview?[key];
    if (raw is! List || raw.isEmpty) return const [];
    return [
      const SizedBox(height: 4),
      Text(
        title,
        style: const TextStyle(
          color: AppColors.textSecondary,
          fontSize: 10.6,
          fontWeight: FontWeight.w700,
        ),
      ),
      const SizedBox(height: 2),
      ...raw
          .whereType<String>()
          .take(3)
          .map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 2),
              child: Text(
                '• $item',
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 11,
                  height: 1.32,
                ),
              ),
            ),
          ),
    ];
  }

  Widget _buildHistoryPanel() {
    final plan = _current;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(
                Icons.history_rounded,
                size: 16,
                color: AppColors.info,
              ),
              const SizedBox(width: 7),
              const Expanded(
                child: Text(
                  'Version history',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Text(
                '${_history.length}',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11.5,
                ),
              ),
            ],
          ),
          const SizedBox(height: 5),
          const Text(
            'Every saved edit is a restorable version. Restore creates a new revision — old versions are never overwritten.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.2,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 8),
          if (plan == null)
            const Text(
              'Open a plan to see its versions.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 11.8),
            )
          else if (_history.isEmpty)
            const Text(
              'No history loaded yet.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 11.8),
            )
          else
            ..._history.take(40).map((entry) {
              final isCurrent = entry.entryId == _currentEntryId;
              final dt = DateTime.tryParse(entry.createdAt)?.toLocal();
              final when = dt == null
                  ? ''
                  : DateFormat('dd MMM, HH:mm').format(dt);
              return Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.fromLTRB(9, 7, 6, 7),
                decoration: BoxDecoration(
                  color: isCurrent
                      ? AppColors.primary.withValues(alpha: 0.08)
                      : AppColors.surfaceLighter.withValues(alpha: 0.3),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: isCurrent
                        ? AppColors.primary.withValues(alpha: 0.45)
                        : AppColors.glassBorder,
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            entry.label,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 11.8,
                              fontWeight: isCurrent
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              height: 1.3,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'v${entry.version} · r${entry.revision}${when.isEmpty ? '' : ' · $when'}${entry.restoredFrom != null ? ' · restored' : ''}',
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 10.3,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (isCurrent)
                      Container(
                        margin: const EdgeInsets.only(left: 4, top: 2),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.primary.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(5),
                        ),
                        child: const Text(
                          'Current',
                          style: TextStyle(
                            color: AppColors.primary,
                            fontSize: 9.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      )
                    else
                      IconButton(
                        tooltip: 'Restore this version',
                        onPressed: _saving
                            ? null
                            : () => _restoreHistoryEntry(entry),
                        visualDensity: VisualDensity.compact,
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 30,
                          minHeight: 30,
                        ),
                        icon: const Icon(
                          Icons.restore_rounded,
                          size: 17,
                          color: AppColors.info,
                        ),
                      ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildSelectedPanel() {
    final objs = _selectedObjects;
    final obj = objs.length == 1 ? objs.first : null;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(Icons.touch_app_outlined, size: 16, color: AppColors.info),
              SizedBox(width: 7),
              Text(
                'Selected object',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 9),
          if (objs.isEmpty)
            const Text(
              'Tap an item on the floorplan to select it. Drag to move; use the buttons here to lock, resize, rename, rotate or remove it. Shift/ctrl tap or drag on empty floor selects multiple.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
                height: 1.4,
              ),
            )
          else if (objs.length > 1) ...[
            Text(
              '${objs.length} objects selected',
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              objs.take(4).map((o) => o.label).join(', ') +
                  (objs.length > 4 ? ' +${objs.length - 4} more' : ''),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.5,
                height: 1.35,
              ),
            ),
            const SizedBox(height: 5),
            Wrap(
              spacing: 6,
              runSpacing: 5,
              children: [
                _tagChip('${objs.length} selected', AppColors.primary),
                if (objs.any((o) => o.locked))
                  _tagChip(
                    '${objs.where((o) => o.locked).length} locked',
                    AppColors.warning,
                  ),
              ],
            ),
            const SizedBox(height: 9),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                _miniAction(
                  icon: Icons.align_horizontal_left_rounded,
                  label: 'Left',
                  onTap: _saving ? null : () => _alignSelected('left'),
                ),
                _miniAction(
                  icon: Icons.align_horizontal_center_rounded,
                  label: 'H centre',
                  onTap: _saving ? null : () => _alignSelected('hcenter'),
                ),
                _miniAction(
                  icon: Icons.align_horizontal_right_rounded,
                  label: 'Right',
                  onTap: _saving ? null : () => _alignSelected('right'),
                ),
                _miniAction(
                  icon: Icons.align_vertical_top_rounded,
                  label: 'Top',
                  onTap: _saving ? null : () => _alignSelected('top'),
                ),
                _miniAction(
                  icon: Icons.align_vertical_center_rounded,
                  label: 'V centre',
                  onTap: _saving ? null : () => _alignSelected('vcenter'),
                ),
                _miniAction(
                  icon: Icons.horizontal_distribute_rounded,
                  label: 'Distribute H',
                  onTap: _saving ? null : () => _distributeSelected(true),
                ),
                _miniAction(
                  icon: Icons.vertical_distribute_rounded,
                  label: 'Distribute V',
                  onTap: _saving ? null : () => _distributeSelected(false),
                ),
                _miniAction(
                  icon: Icons.copy_all_rounded,
                  label: 'Copy',
                  onTap: _saving ? null : _copySelected,
                ),
                if (_clipboardIds.isNotEmpty)
                  _miniAction(
                    icon: Icons.content_paste_rounded,
                    label: 'Paste',
                    onTap: _saving ? null : _pasteClipboard,
                  ),
                _miniAction(
                  icon: Icons.delete_outline_rounded,
                  label: 'Remove',
                  color: AppColors.error,
                  onTap: _saving ? null : _deleteSelected,
                ),
              ],
            ),
            const SizedBox(height: 7),
            const Text(
              'Drag any selected item to move the whole selection together. Locked items stay fixed.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.2,
                height: 1.35,
              ),
            ),
          ] else if (obj != null) ...[
            Text(
              obj.label,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 6,
              runSpacing: 5,
              children: [
                _tagChip(obj.type, AppColors.info),
                _tagChip(obj.layer, AppColors.textSecondary),
                if (obj.locked) _tagChip('Locked', AppColors.warning),
                if (obj.equipmentId != null)
                  _tagChip('Catalog linked', AppColors.success),
                if (obj.seats != null)
                  _tagChip('${obj.seats} seats', AppColors.info),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'x ${_fmt(obj.x)}m · y ${_fmt(obj.y)}m · ${_fmt(obj.width)}m × ${_fmt(obj.depth)}m${obj.rotation != 0 ? ' · ${_fmt(obj.rotation)}°' : ''}',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.8,
                height: 1.35,
              ),
            ),
            if (obj.equipmentId != null) ...[
              const SizedBox(height: 3),
              Text(
                'Equipment: ${obj.equipmentId}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 10.8,
                ),
              ),
            ],
            const SizedBox(height: 10),
            Wrap(
              spacing: 7,
              runSpacing: 7,
              children: [
                _miniAction(
                  icon: obj.locked
                      ? Icons.lock_open_rounded
                      : Icons.lock_outline_rounded,
                  label: obj.locked ? 'Unlock' : 'Lock',
                  onTap: _saving ? null : _toggleLock,
                ),
                _miniAction(
                  icon: Icons.rotate_90_degrees_cw_rounded,
                  label: '+15°',
                  onTap: _saving || obj.locked ? null : _rotateSelected,
                ),
                _miniAction(
                  icon: Icons.edit_outlined,
                  label: 'Size / label',
                  onTap: _saving || obj.locked ? null : _editSelected,
                ),
                _miniAction(
                  icon: Icons.copy_all_rounded,
                  label: 'Copy',
                  onTap: _saving ? null : _copySelected,
                ),
                if (_clipboardIds.isNotEmpty)
                  _miniAction(
                    icon: Icons.content_paste_rounded,
                    label: 'Paste',
                    onTap: _saving ? null : _pasteClipboard,
                  ),
                _miniAction(
                  icon: Icons.delete_outline_rounded,
                  label: 'Remove',
                  color: AppColors.error,
                  onTap: _saving || obj.locked ? null : _deleteSelected,
                ),
              ],
            ),
            if (obj.locked) ...[
              const SizedBox(height: 7),
              const Text(
                'Locked objects cannot be dragged, resized or deleted. The server enforces the same rule.',
                style: TextStyle(
                  color: AppColors.warning,
                  fontSize: 11.2,
                  height: 1.35,
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }

  Widget _miniAction({
    required IconData icon,
    required String label,
    required VoidCallback? onTap,
    Color color = AppColors.textPrimary,
  }) {
    final disabled = onTap == null;
    final effective = disabled
        ? AppColors.textSecondary.withValues(alpha: 0.4)
        : color;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 7),
        decoration: BoxDecoration(
          color: AppColors.surfaceLighter.withValues(alpha: 0.45),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: AppColors.glassBorder),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 14, color: effective),
            const SizedBox(width: 5),
            Text(
              label,
              style: TextStyle(
                color: effective,
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildValidationPanel() {
    final plan = _current;
    if (plan == null) {
      return _panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: const [
            Text(
              'Checks & safety',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            SizedBox(height: 7),
            Text(
              'Checks run automatically after every edit: bounds, overlaps, aisle blocks, exit clearance and seated capacity.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
                height: 1.4,
              ),
            ),
          ],
        ),
      );
    }
    final val = plan.validation;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(
                Icons.fact_check_outlined,
                size: 16,
                color: AppColors.info,
              ),
              const SizedBox(width: 7),
              const Expanded(
                child: Text(
                  'Checks & safety',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              _tagChip(
                val.passed
                    ? 'PRELIMINARY PASS'
                    : '${val.errorCount} ERROR${val.errorCount == 1 ? '' : 'S'}',
                val.passed ? AppColors.success : AppColors.error,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Required review: ${plan.requiresReview ? 'YES — preliminary plan' : 'No'}',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.8,
            ),
          ),
          if (plan.downstreamStale) ...[
            const SizedBox(height: 4),
            Text(
              'Downstream stale after edit: ${plan.staleArtifacts.join(', ')}',
              style: const TextStyle(
                color: AppColors.warning,
                fontSize: 11.5,
                height: 1.35,
              ),
            ),
          ],
          if (val.issues.isNotEmpty) ...[
            const SizedBox(height: 10),
            ...val.issues.map((issue) {
              final isError = issue.severity == 'error';
              final color = isError ? AppColors.error : AppColors.warning;
              return Padding(
                padding: const EdgeInsets.only(bottom: 7),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      isError
                          ? Icons.error_outline_rounded
                          : Icons.warning_amber_rounded,
                      size: 14,
                      color: color,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        issue.message,
                        style: TextStyle(
                          color: color,
                          fontSize: 11.5,
                          height: 1.4,
                        ),
                      ),
                    ),
                  ],
                ),
              );
            }),
          ] else ...[
            const SizedBox(height: 8),
            const Text(
              'No geometry conflicts detected in the saved version. Still verify dimensions, exits and local fire norms on site.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.8,
                height: 1.4,
              ),
            ),
          ],
          if (plan.warnings.isNotEmpty) ...[
            const SizedBox(height: 6),
            ...plan.warnings.map(
              (w) => Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Text(
                  'Note: $w',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.4,
                    height: 1.35,
                  ),
                ),
              ),
            ),
          ],
          if (plan.assumptions.isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text(
              'Assumptions (not verified)',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            ...plan.assumptions
                .take(5)
                .map(
                  (a) => Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Text(
                      '• $a',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.2,
                        height: 1.35,
                      ),
                    ),
                  ),
                ),
          ],
          const SizedBox(height: 6),
          Text(
            plan.disclaimer,
            style: TextStyle(
              color: AppColors.warning.withValues(alpha: 0.85),
              fontSize: 10.5,
              height: 1.35,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBomPanel() {
    final plan = _current;
    if (plan == null) return const SizedBox.shrink();
    final priced = plan.bom.fold<int>(
      0,
      (sum, b) => sum + (b.lineTotalPaise ?? 0),
    );
    final unpriced = plan.bom.where((b) => b.unitPricePaise == null).length;
    final shortfall = plan.seatedCapacity < plan.guestCount;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(
                Icons.receipt_long_outlined,
                size: 16,
                color: AppColors.primary,
              ),
              SizedBox(width: 7),
              Text(
                'Capacity & BOM',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Text(
                '${plan.seatedCapacity} / ${plan.guestCount}',
                style: TextStyle(
                  color: shortfall ? AppColors.error : AppColors.success,
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  plan.layoutMode == 'cocktail'
                      ? 'guests accommodated at highboy tables'
                      : plan.layoutMode == 'exhibition'
                      ? 'visitors accommodated (booths + standing area)'
                      : 'seated guests in placed layout',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.5,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: plan.guestCount <= 0
                  ? 0
                  : math.min(1, plan.seatedCapacity / plan.guestCount),
              minHeight: 6,
              backgroundColor: AppColors.surfaceLighter,
              valueColor: AlwaysStoppedAnimation(
                shortfall ? AppColors.error : AppColors.success,
              ),
            ),
          ),
          if (shortfall) ...[
            const SizedBox(height: 6),
            Text(
              'Short by ${plan.guestCount - plan.seatedCapacity} seats — enlarge the room, lower guests or change layout mode.',
              style: const TextStyle(
                color: AppColors.error,
                fontSize: 11.4,
                height: 1.35,
              ),
            ),
          ],
          const SizedBox(height: 12),
          if (plan.bom.isEmpty)
            const Text(
              'No billable items yet.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
            )
          else ...[
            ...plan.bom.map(
              (line) => Padding(
                padding: const EdgeInsets.only(bottom: 7),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${_fmt(line.quantity)} ${line.unit} × ${line.label}',
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 11.8,
                              fontWeight: FontWeight.w600,
                              height: 1.3,
                            ),
                          ),
                          Text(
                            line.unitPricePaise == null
                                ? (line.equipmentId == null
                                      ? 'preliminary estimate — not priced'
                                      : 'catalog price missing')
                                : '${_inr.format(line.unitPricePaise! / 100)} each',
                            style: TextStyle(
                              color: line.unitPricePaise == null
                                  ? AppColors.warning
                                  : AppColors.textSecondary,
                              fontSize: 10.7,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      line.lineTotalPaise == null
                          ? '—'
                          : _inr.format(line.lineTotalPaise! / 100),
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 11.8,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const Divider(color: AppColors.glassBorder, height: 14),
            Text(
              'Priced total: ${_inr.format(priced / 100)}',
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            if (unpriced > 0) ...[
              const SizedBox(height: 3),
              Text(
                '$unpriced line${unpriced == 1 ? '' : 's'} not priced (excluded from total). Add verified prices in Admin → Equipment & Kits.',
                style: const TextStyle(
                  color: AppColors.warning,
                  fontSize: 11,
                  height: 1.35,
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}

class _EditObjectDialog extends StatefulWidget {
  final DesignObjectModel object;

  const _EditObjectDialog({required this.object});

  @override
  State<_EditObjectDialog> createState() => _EditObjectDialogState();
}

class _EditObjectDialogState extends State<_EditObjectDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _label;
  late final TextEditingController _width;
  late final TextEditingController _depth;
  late final TextEditingController _height;
  late final TextEditingController _rotation;

  @override
  void initState() {
    super.initState();
    String fmt(double v) => v == v.roundToDouble()
        ? v.toStringAsFixed(0)
        : v
              .toStringAsFixed(2)
              .replaceFirst(RegExp(r'0+$'), '')
              .replaceFirst(RegExp(r'\.$'), '');
    _label = TextEditingController(text: widget.object.label);
    _width = TextEditingController(text: fmt(widget.object.width));
    _depth = TextEditingController(text: fmt(widget.object.depth));
    _height = TextEditingController(
      text: widget.object.heightM == null ? '' : fmt(widget.object.heightM!),
    );
    _rotation = TextEditingController(text: fmt(widget.object.rotation));
  }

  @override
  void dispose() {
    _label.dispose();
    _width.dispose();
    _depth.dispose();
    _height.dispose();
    _rotation.dispose();
    super.dispose();
  }

  InputDecoration _dec(String label) => InputDecoration(
    labelText: label,
    labelStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
    filled: true,
    fillColor: AppColors.surfaceLighter.withValues(alpha: 0.55),
    isDense: true,
    contentPadding: const EdgeInsets.symmetric(horizontal: 11, vertical: 11),
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(9),
      borderSide: const BorderSide(color: AppColors.glassBorder),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(9),
      borderSide: const BorderSide(color: AppColors.glassBorder),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(9),
      borderSide: BorderSide(color: AppColors.primary.withValues(alpha: 0.7)),
    ),
  );

  void _save() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final patch = <String, dynamic>{
      'label': _label.text.trim(),
      'width': double.parse(_width.text.trim()),
      'depth': double.parse(_depth.text.trim()),
      'rotation': double.parse(_rotation.text.trim()),
    };
    if (_height.text.trim().isNotEmpty) {
      patch['heightM'] = double.parse(_height.text.trim());
    }
    Navigator.of(context).pop(patch);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      title: const Text(
        'Edit object geometry',
        style: TextStyle(
          color: AppColors.textPrimary,
          fontSize: 16.5,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 420,
        child: Form(
          key: _formKey,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextFormField(
                  controller: _label,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _dec('Label'),
                  validator: (v) =>
                      (v ?? '').trim().isEmpty ? 'Label cannot be empty' : null,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _width,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Width (m)'),
                        validator: (v) {
                          final n = double.tryParse((v ?? '').trim());
                          return n == null || n <= 0 ? 'Positive number' : null;
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextFormField(
                        controller: _depth,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Depth (m)'),
                        validator: (v) {
                          final n = double.tryParse((v ?? '').trim());
                          return n == null || n <= 0 ? 'Positive number' : null;
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _height,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Height (m)'),
                        validator: (v) {
                          final text = (v ?? '').trim();
                          if (text.isEmpty) return null;
                          final n = double.tryParse(text);
                          return n == null || n <= 0 ? 'Positive number' : null;
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextFormField(
                        controller: _rotation,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                          signed: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Rotation (°)'),
                        validator: (v) {
                          final n = double.tryParse((v ?? '').trim());
                          return n == null ? 'Enter degrees' : null;
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                const Text(
                  'Changes are validated on the server. Moving or resizing into another object is saved with a visible conflict warning; locked objects must be unlocked first.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.3,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text(
            'Cancel',
            style: TextStyle(color: AppColors.textSecondary),
          ),
        ),
        ElevatedButton(
          onPressed: _save,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: Colors.black,
            elevation: 0,
            minimumSize: const Size(0, 42),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(9),
            ),
          ),
          child: const Text(
            'Save changes',
            style: TextStyle(
              color: Colors.black,
              fontWeight: FontWeight.w700,
              fontSize: 13,
            ),
          ),
        ),
      ],
    );
  }
}
