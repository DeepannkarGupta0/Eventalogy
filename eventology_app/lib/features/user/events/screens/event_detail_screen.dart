import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/responsive_web_container.dart';
import '../../../../services/artifact_action_service.dart';
import '../../../../services/firestore/events_repository.dart';
import '../../../../services/firestore/bookings_repository.dart';
import '../../../../models/events_model.dart';
import '../../../../models/bookings_model.dart';
import '../../../../models/production_artifact_model.dart';
import '../../ai/models/agent_workflow_models.dart';
import '../../ai/services/agent_api_service.dart';
import '../widgets/interactive_technical_floorplan_viewer.dart';
import '../../../../models/spatial_floorplan_model.dart';

class EventDetailScreen extends StatefulWidget {
  final String eventId;

  const EventDetailScreen({super.key, required this.eventId});

  @override
  State<EventDetailScreen> createState() => _EventDetailScreenState();
}

class _EventDetailScreenState extends State<EventDetailScreen> {
  int _selectedTabIndex = 0;
  late Future<EventModel?> _eventFuture;
  AgentStateSnapshot? _workflowSnapshot;
  bool _workflowLoading = false;
  bool _workflowError = false;
  bool _workflowRequested = false;
  int _bookingsReloadToken = 0;

  final List<String> _tabs = const [
    'Specifications',
    'Equipment BOM',
    'Floorplan CAD',
    'Life-Safety',
    'Vendor Quotes',
    'Run of Show',
  ];

  static const List<IconData> _tabIcons = [
    Icons.list_alt_outlined,
    Icons.inventory_2_outlined,
    Icons.map_outlined,
    Icons.health_and_safety_outlined,
    Icons.request_quote_outlined,
    Icons.schedule_outlined,
  ];

  String _formatInr(num amount) {
    return '₹${NumberFormat('#,##,###', 'en_IN').format(amount)}';
  }

  String _formatDate(DateTime date) {
    return DateFormat('dd MMM yyyy').format(date);
  }

  @override
  void initState() {
    super.initState();
    _eventFuture = EventsRepository.getEvent(widget.eventId);
  }

  void _reloadEvent() {
    setState(() {
      _eventFuture = EventsRepository.getEvent(widget.eventId);
      _workflowSnapshot = null;
      _workflowRequested = false;
      _workflowLoading = false;
      _workflowError = false;
      _bookingsReloadToken++;
    });
  }

  Future<void> _ensureWorkflowLoaded(EventModel event) async {
    if (_workflowRequested) return;
    _workflowRequested = true;
    if (mounted) {
      setState(() {
        _workflowLoading = true;
        _workflowError = false;
      });
    }

    try {
      final api = AgentApiService();
      AgentStateSnapshot? snap = await api.fetchEventWorkflow(event.eventId);
      if (snap == null) {
        final wfId = event.workflowId ?? event.conversationId;
        if (wfId != null && wfId.isNotEmpty) {
          snap = await api.fetchStatus(wfId);
        }
      }
      if (mounted) {
        setState(() {
          _workflowSnapshot = snap;
          _workflowLoading = false;
          _workflowError = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _workflowLoading = false;
          _workflowError = true;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppColors.textPrimary),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go('/my-events');
            }
          },
        ),
        title: const Text(
          'Event details',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        centerTitle: false,
        actions: [
          IconButton(
            tooltip: 'Refresh event',
            icon: const Icon(
              Icons.refresh_rounded,
              color: AppColors.textPrimary,
            ),
            onPressed: _reloadEvent,
          ),
          const SizedBox(width: 4),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.glassBorder),
        ),
      ),
      body: FutureBuilder<EventModel?>(
        future: _eventFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CircularProgressIndicator(color: AppColors.primary),
                  SizedBox(height: 14),
                  Text(
                    'Loading event...',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 13,
                    ),
                  ),
                ],
              ),
            );
          }

          if (snapshot.hasError) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 460),
                  child: _buildPanelMessage(
                    icon: Icons.cloud_off_rounded,
                    title: "Couldn't load this event",
                    body: 'Check your connection and try again.',
                    action: OutlinedButton(
                      onPressed: _reloadEvent,
                      child: const Text('Try again'),
                    ),
                  ),
                ),
              ),
            );
          }

          final event = snapshot.data;
          if (event == null) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 460),
                  child: _buildPanelMessage(
                    icon: Icons.search_off_rounded,
                    title: 'Event not found',
                    body: 'This event may have been removed or is not available for this account.',
                    action: OutlinedButton(
                      onPressed: () => context.go('/my-events'),
                      child: const Text('Back to events'),
                    ),
                  ),
                ),
              ),
            );
          }

          if (!_workflowRequested) {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) _ensureWorkflowLoaded(event);
            });
          }

          return Column(
            children: [
              _buildHeaderSection(event),
              _buildStudioTabBar(),
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(vertical: 24),
                  child: ResponsiveWebContainer(
                    maxWidth: 1120,
                    child: _buildActiveTabContent(event),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildHeaderSection(EventModel event) {
    final cityRaw = _humanizeId(event.locationId);
    final city = cityRaw.isEmpty ? 'Location not set' : cityRaw;
    final guestsLabel = event.guestCount != null
        ? '${event.guestCount} guests'
        : 'Guests not set';
    final budgetLabel = event.budget != null
        ? '${_formatInr(event.budget!)} budget'
        : 'Budget not set';
    final statusLabel = _titleCase(event.status.replaceAll('_', ' '));

    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      padding: const EdgeInsets.symmetric(vertical: 20),
      child: ResponsiveWebContainer(
        maxWidth: 1120,
        child: Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 16,
          runSpacing: 14,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      event.title.isNotEmpty ? event.title : 'Event workspace',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 22,
                        fontWeight: FontWeight.w700,
                        letterSpacing: -0.5,
                        height: 1.2,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceLighter,
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: Text(
                        statusLabel,
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 16,
                  runSpacing: 6,
                  children: [
                    _buildHeaderMeta(
                      Icons.calendar_today_outlined,
                      _formatDate(event.eventDate.toDate()),
                    ),
                    _buildHeaderMeta(Icons.location_on_outlined, city),
                    _buildHeaderMeta(Icons.people_outline, guestsLabel),
                    _buildHeaderMeta(Icons.payments_outlined, budgetLabel),
                  ],
                ),
              ],
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ElevatedButton.icon(
                  onPressed: () => _showClientSummarySheet(context, event),
                  icon: const Icon(Icons.description_outlined, size: 16),
                  label: const Text(
                    'Client summary & checkout',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 13,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeaderMeta(IconData icon, String text) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, color: AppColors.textSecondary, size: 15),
        const SizedBox(width: 6),
        Text(
          text,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }

  Widget _buildStudioTabBar() {
    final isDesktop = MediaQuery.of(context).size.width >= 960;
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        color: AppColors.background,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: ResponsiveWebContainer(
        maxWidth: 1120,
        padding: EdgeInsets.symmetric(horizontal: isDesktop ? 28 : 16),
        child: SizedBox(
          height: 40,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: _tabs.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (context, idx) {
              final isActive = _selectedTabIndex == idx;
              return Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: () => setState(() => _selectedTabIndex = idx),
                  borderRadius: BorderRadius.circular(10),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: isActive ? AppColors.surface : Colors.transparent,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                        color: isActive
                            ? AppColors.primary.withValues(alpha: 0.45)
                            : AppColors.glassBorder.withValues(alpha: 0.5),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          _tabIcons[idx],
                          size: 15,
                          color: isActive
                              ? AppColors.primary
                              : AppColors.textSecondary,
                        ),
                        const SizedBox(width: 7),
                        Text(
                          _tabs[idx],
                          style: TextStyle(
                            color: isActive
                                ? AppColors.textPrimary
                                : AppColors.textSecondary,
                            fontWeight: isActive
                                ? FontWeight.w600
                                : FontWeight.w500,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _buildActiveTabContent(EventModel event) {
    switch (_selectedTabIndex) {
      case 0:
        return _buildSpecificationsTab(event);
      case 1:
        return _buildBomTableTab(event);
      case 2:
        return _buildFloorplanCadTab(event);
      case 3:
        return _buildLifeSafetyTab(event);
      case 4:
        return _buildProcurementTab(event);
      case 5:
      default:
        return _buildRunOfShowTab(event);
    }
  }

  Widget _buildSpecificationsTab(EventModel event) {
    final reqs = event.requirements ?? {};
    final rawServices =
        reqs['requiredServices'] ??
        _workflowSnapshot?.eventPlan?['requiredServices'] ??
        reqs['preferences'];
    final services = rawServices is List
        ? rawServices
              .map((e) => e.toString().trim())
              .where((e) => e.isNotEmpty)
              .toSet()
              .toList()
        : <String>[];
    final location = _humanizeId(event.locationId);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Event overview',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: [
              _buildSpecRow(
                'Event date',
                _formatDate(event.eventDate.toDate()),
              ),
              const Divider(color: AppColors.glassBorder, height: 24),
              _buildSpecRow(
                'Expected guests',
                event.guestCount != null
                    ? '${event.guestCount} guests'
                    : 'Not set',
              ),
              const Divider(color: AppColors.glassBorder, height: 24),
              _buildSpecRow(
                'Target budget',
                event.budget != null ? _formatInr(event.budget!) : 'Not set',
              ),
              const Divider(color: AppColors.glassBorder, height: 24),
              _buildSpecRow(
                'City / region',
                location.isEmpty ? 'Not set' : location,
              ),
            ],
          ),
        ),
        const SizedBox(height: 26),
        const Text(
          'Services & scope',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        if (services.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: const Text(
              'No services have been listed yet. Run the Event Planner to add what this event needs.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.45,
              ),
            ),
          )
        else
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: services
                .map(
                  (s) => Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 9,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.check_circle_rounded,
                          color: AppColors.primary,
                          size: 15,
                        ),
                        const SizedBox(width: 7),
                        Text(
                          s,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                )
                .toList(),
          ),
      ],
    );
  }

  Widget _buildBomTableTab(EventModel event) {
    final liveItems = _workflowSnapshot?.budgetBreakdown?.lineItems ?? const [];
    final bomItems = liveItems
        .map(
          (e) => {
            'category': e.category,
            'desc': e.item,
            'qty': e.quantity != null
                ? '${e.quantity} ${e.unit ?? 'Units'}'
                : (e.unit ?? '1 Set'),
            'cost': e.cost.round(),
          },
        )
        .toList();

    if (bomItems.isEmpty) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Equipment & Production BOM',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 17,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 14),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: const Text(
              'No equipment list has been generated for this event yet. Run the Event Planner to build one.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.4,
              ),
            ),
          ),
        ],
      );
    }

    final totalBom = bomItems.fold<int>(
      0,
      (sum, i) => sum + (i['cost'] as int),
    );
    final bomArtifact = _findArtifact(
      (a) => a.type == 'equipment_bom' || a.artifactId.startsWith('bom-'),
    );
    final wfId = _resolvedWorkflowId(event);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 12,
          runSpacing: 10,
          children: [
            const Text(
              'Equipment & Production BOM',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: () {
                    final csv = StringBuffer(
                      'Category,Description,Qty,EstimatedCostINR\n',
                    );
                    for (final item in bomItems) {
                      final cat =
                          '"${item['category'].toString().replaceAll('"', '""')}"';
                      final desc =
                          '"${item['desc'].toString().replaceAll('"', '""')}"';
                      final qty =
                          '"${item['qty'].toString().replaceAll('"', '""')}"';
                      csv.writeln('$cat,$desc,$qty,${item['cost']}');
                    }
                    ArtifactActionService.downloadTextOrBytes(
                      context,
                      bytes: Uint8List.fromList(utf8.encode(csv.toString())),
                      fileName: '${event.eventId}-bom.csv',
                      mimeType: 'text/csv',
                      clipboardFallbackText: csv.toString(),
                      label: 'BOM CSV',
                    );
                  },
                  icon: const Icon(Icons.download_rounded, size: 15),
                  label: const Text(
                    'Export CSV',
                    style: TextStyle(fontSize: 12.5),
                  ),
                  style: OutlinedButton.styleFrom(
                    side: const BorderSide(color: AppColors.glassBorder),
                    foregroundColor: AppColors.textPrimary,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                  ),
                ),
                ElevatedButton.icon(
                  onPressed: () => ArtifactActionService.exportPdf(
                    context,
                    workflowId: wfId,
                    artifact: bomArtifact,
                    fallbackTitle: '${event.title} — Equipment BOM',
                    fallbackSummary:
                        'Itemized equipment and production budget BOM (Total: ₹$totalBom).',
                  ),
                  icon: const Icon(Icons.picture_as_pdf_rounded, size: 15),
                  label: const Text(
                    'PDF',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 14),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
                decoration: const BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(12)),
                ),
                child: const Row(
                  children: [
                    Expanded(
                      flex: 3,
                      child: Text(
                        'Department / Item',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Expanded(
                      flex: 1,
                      child: Text(
                        'Qty',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Expanded(
                      flex: 2,
                      child: Text(
                        'Estimate',
                        textAlign: TextAlign.right,
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              ...bomItems.map(
                (item) => Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 14,
                  ),
                  decoration: const BoxDecoration(
                    border: Border(
                      bottom: BorderSide(
                        color: AppColors.glassBorder,
                        width: 0.5,
                      ),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        flex: 3,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item['desc'] as String,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              item['category'] as String,
                              style: const TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 11.5,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Expanded(
                        flex: 1,
                        child: Text(
                          item['qty'] as String,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12.5,
                          ),
                        ),
                      ),
                      Expanded(
                        flex: 2,
                        child: Text(
                          _formatInr(item['cost'] as int),
                          textAlign: TextAlign.right,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontWeight: FontWeight.w600,
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 14,
                ),
                decoration: const BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.vertical(
                    bottom: Radius.circular(12),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Total Estimated BOM',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                        fontSize: 13.5,
                      ),
                    ),
                    Text(
                      _formatInr(totalBom),
                      style: const TextStyle(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  String _resolvedWorkflowId(EventModel event) {
    if (_workflowSnapshot != null && _workflowSnapshot!.workflowId.isNotEmpty) {
      return _workflowSnapshot!.workflowId;
    }
    if (event.workflowId != null && event.workflowId!.isNotEmpty) {
      return event.workflowId!;
    }
    if (event.conversationId != null && event.conversationId!.isNotEmpty) {
      return event.conversationId!;
    }
    return event.eventId;
  }

  List<ProductionArtifact> _allArtifacts(EventModel? event) {
    final list = <ProductionArtifact>[];
    final snapArts = _workflowSnapshot?.artifacts ?? const [];
    for (final raw in snapArts) {
      list.add(ProductionArtifact.fromJson(Map<String, dynamic>.from(raw)));
    }
    final reqArts = event?.requirements?['artifacts'];
    if (reqArts is List) {
      for (final item in reqArts) {
        if (item is Map) {
          list.add(
            ProductionArtifact.fromJson(Map<String, dynamic>.from(item)),
          );
        }
      }
    }
    return list;
  }

  ProductionArtifact? _findArtifact(
    bool Function(ProductionArtifact) test, {
    EventModel? event,
  }) {
    for (final art in _allArtifacts(event)) {
      if (test(art)) return art;
    }
    return null;
  }

  TechnicalFloorplanModel? _resolveFloorplan(
    EventModel event,
    ProductionArtifact? floorplanArtifact,
  ) {
    if (floorplanArtifact != null) {
      return TechnicalFloorplanModel.fromArtifact(floorplanArtifact);
    }

    final reqs = event.requirements;
    if (reqs != null) {
      for (final key in [
        'spatialLayout',
        'floorplan',
        'layout',
        'spatialModel',
      ]) {
        final rawLayout = reqs[key];
        if (rawLayout is Map) {
          final parsed = TechnicalFloorplanModel.tryParseSpatialLayoutJson(
            Map<String, dynamic>.from(rawLayout),
            fallbackMeta: {
              'venueName': event.title.isNotEmpty ? event.title : 'Event Venue',
              'workflowId': _resolvedWorkflowId(event),
            },
          );
          if (parsed != null) return parsed;
        }
      }
      final parsedFromReqs = TechnicalFloorplanModel.tryParseSpatialLayoutJson(
        reqs,
        fallbackMeta: {
          'venueName': event.title.isNotEmpty ? event.title : 'Event Venue',
          'workflowId': _resolvedWorkflowId(event),
        },
      );
      if (parsedFromReqs != null) return parsedFromReqs;
    }

    return null;
  }

  Widget _buildFloorplanCadTab(EventModel event) {
    final floorplanArtifact =
        _findArtifact(
          (a) =>
              a.type == 'spatial_layout' &&
              !a.artifactId.startsWith('spatial-3d'),
          event: event,
        ) ??
        _findArtifact(
          (a) =>
              a.type == 'spatial_layout' ||
              a.artifactId.contains('spatial-layout') ||
              a.artifactId.contains('floorplan'),
          event: event,
        );
    final cadArtifact = _findArtifact(
      (a) => a.type == 'cad_export' || a.format.toLowerCase() == 'dxf',
      event: event,
    );

    final floorplan = _resolveFloorplan(event, floorplanArtifact);
    if (floorplan == null) {
      if (_workflowLoading) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Floorplan & CAD',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 14),
            _buildPanelMessage(
              icon: Icons.hourglass_empty_rounded,
              title: 'Checking floorplan...',
              body: 'Looking for a saved spatial layout for this event.',
            ),
          ],
        );
      }
      if (_workflowError) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Floorplan & CAD',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 14),
            _buildPanelMessage(
              icon: Icons.cloud_off_rounded,
              title: "Couldn't check floorplan",
              body: 'We could not reach the planning service. Check your connection and try again.',
              action: OutlinedButton(
                onPressed: () {
                  setState(() {
                    _workflowRequested = false;
                    _workflowError = false;
                  });
                  _ensureWorkflowLoaded(event);
                },
                child: const Text('Try again'),
              ),
            ),
          ],
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Floorplan & CAD',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 17,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 14),
          _buildPanelMessage(
            icon: Icons.map_outlined,
            title: 'No floorplan yet',
            body: 'Run the Event Planner to generate a spatial layout. It will appear here with CAD export options.',
            action: OutlinedButton(
              onPressed: () => context.go('/planner'),
              child: const Text('Open Event Planner'),
            ),
          ),
        ],
      );
    }

    final wfId = _resolvedWorkflowId(event);

    void triggerDxf() => ArtifactActionService.exportDxf(
      context,
      cadArtifact: cadArtifact,
      floorplan: floorplan,
    );

    void triggerDrawio() => ArtifactActionService.openInDrawio(
      context,
      floorplan: floorplan,
      artifact: floorplanArtifact,
    );

    void triggerPdf() => ArtifactActionService.exportPdf(
      context,
      workflowId: wfId,
      artifact: floorplanArtifact,
      fallbackTitle: '${event.title} — Spatial CAD Floorplan',
      fallbackSummary:
          '${floorplan.roomLengthM.toStringAsFixed(1)}m × ${floorplan.roomWidthM.toStringAsFixed(1)}m floorplan with ${floorplan.exits.length} exits.',
    );

    VoidCallback? triggerSvg;
    if (floorplanArtifact != null &&
        (floorplanArtifact.format.toLowerCase() == 'svg' ||
            floorplanArtifact.content.contains('<svg'))) {
      triggerSvg = () =>
          ArtifactActionService.downloadArtifact(context, floorplanArtifact);
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 12,
          runSpacing: 12,
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Spatial Layout & CAD Floorplan',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 17,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 9,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.success.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: AppColors.success.withValues(alpha: 0.4),
                        ),
                      ),
                      child: Text(
                        _workflowLoading
                            ? 'Loading floorplan...'
                            : 'Floorplan ready',
                        style: const TextStyle(
                          color: AppColors.success,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: triggerDxf,
                  icon: const Icon(Icons.download_rounded, size: 14),
                  label: const Text('DXF', style: TextStyle(fontSize: 12)),
                  style: OutlinedButton.styleFrom(
                    side: const BorderSide(color: AppColors.glassBorder),
                    foregroundColor: AppColors.textPrimary,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: triggerPdf,
                  icon: const Icon(Icons.picture_as_pdf_rounded, size: 14),
                  label: const Text(
                    'PDF',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                  ),
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(
                      color: AppColors.primary.withValues(alpha: 0.5),
                    ),
                    foregroundColor: AppColors.primary,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                  ),
                ),
                ElevatedButton.icon(
                  onPressed: triggerDrawio,
                  icon: const Icon(Icons.open_in_new_rounded, size: 14),
                  label: const Text(
                    'Edit in Draw.io',
                    style: TextStyle(fontSize: 12),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 14),
        SizedBox(
          height: MediaQuery.of(context).size.width >= 960 ? 600 : 460,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: InteractiveTechnicalFloorplanViewer(
              floorplan: floorplan,
              onExportDxf: triggerDxf,
              onExportDrawio: triggerDrawio,
              onExportPdf: triggerPdf,
              onExportSvg: triggerSvg,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildLifeSafetyTab(EventModel event) {
    final lifeSafetyArtifact = _findArtifact(
      (a) =>
          a.artifactId.startsWith('life-safety-egress') ||
          a.title.toLowerCase().contains('life-safety') ||
          a.title.toLowerCase().contains('egress'),
      event: event,
    );

    if (lifeSafetyArtifact == null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Life-Safety & Egress Screening',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 17,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: const Text(
              'No life-safety screening has been generated for this event yet. Run the Event Planner to generate a preliminary screening.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
                height: 1.4,
              ),
            ),
          ),
        ],
      );
    }

    final meta = lifeSafetyArtifact.metadata;
    final passed = meta['preliminaryScreeningPassed'] as bool?;
    final statusLabel = passed == true
        ? 'Preliminary screening passed'
        : 'Requires technical review';
    final statusColor = passed == true ? AppColors.success : AppColors.warning;
    final occupantCount = meta['evaluatedGuestCount'];
    final wfId = _resolvedWorkflowId(event);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Life-Safety & Egress Screening',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Row(
            children: [
              Icon(
                passed == true
                    ? Icons.verified_rounded
                    : Icons.warning_amber_rounded,
                color: statusColor,
                size: 24,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      statusLabel,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      lifeSafetyArtifact.summary,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (occupantCount != null) ...[
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: _buildSpecRow(
              'Declared Occupant Load',
              '$occupantCount Persons',
            ),
          ),
        ],
        const SizedBox(height: 14),
        const Text(
          'Preliminary screening only. A licensed fire-safety professional and local Fire NOC approval are still required.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 12,
            height: 1.4,
          ),
        ),
        const SizedBox(height: 14),
        OutlinedButton.icon(
          onPressed: () => ArtifactActionService.exportPdf(
            context,
            workflowId: wfId,
            artifact: lifeSafetyArtifact,
            fallbackTitle: '${event.title} — Life-Safety Screening',
            fallbackSummary: lifeSafetyArtifact.summary,
          ),
          icon: const Icon(Icons.picture_as_pdf_rounded, size: 17),
          label: const Text('Download Safety Report'),
          style: OutlinedButton.styleFrom(
            side: const BorderSide(color: AppColors.glassBorder),
            foregroundColor: AppColors.textPrimary,
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildProcurementTab(EventModel event) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 12,
          runSpacing: 10,
          children: [
            const Text(
              'Vendor quotes & bookings',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            ElevatedButton.icon(
              onPressed: () {
                final workflowId = event.conversationId ?? event.eventId;
                context.push(
                  '/procurement/$workflowId',
                  extra: {'eventName': event.title},
                );
              },
              icon: const Icon(Icons.request_quote_outlined, size: 15),
              label: const Text(
                'Open quotes',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
                minimumSize: const Size(0, 42),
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
        ),
        const SizedBox(height: 14),
        StreamBuilder<List<BookingModel>>(
          key: ValueKey(_bookingsReloadToken),
          stream: BookingsRepository.streamEventBookings(event.eventId),
          builder: (context, bookingSnapshot) {
            if (bookingSnapshot.hasError) {
              return _buildPanelMessage(
                icon: Icons.cloud_off_rounded,
                title: "Couldn't load bookings",
                body: 'Check your connection and try again.',
                action: OutlinedButton(
                  onPressed: () => setState(() => _bookingsReloadToken++),
                  child: const Text('Try again'),
                ),
              );
            }
            if (bookingSnapshot.connectionState == ConnectionState.waiting) {
              return _buildPanelMessage(
                icon: Icons.hourglass_empty_rounded,
                title: 'Loading bookings...',
                body: 'Checking confirmed bookings and quotes for this event.',
              );
            }
            final bookings = bookingSnapshot.data ?? [];
            if (bookings.isEmpty) {
              return Container(
                width: double.infinity,
                padding: const EdgeInsets.all(28),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Column(
                  children: [
                    const Icon(
                      Icons.receipt_long_outlined,
                      color: AppColors.textSecondary,
                      size: 32,
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'No bookings confirmed yet',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Open vendor quotes to compare verified bids and start checkout.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: () {
                        final workflowId =
                            event.conversationId ?? event.eventId;
                        context.push(
                          '/procurement/$workflowId',
                          extra: {'eventName': event.title},
                        );
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.black,
                        elevation: 0,
                      ),
                      child: const Text('Open Vendor Quotes'),
                    ),
                  ],
                ),
              );
            }
            return Column(
              children: bookings
                  .map(
                    (b) => Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Contract #${b.id.length > 8 ? b.id.substring(0, 8).toUpperCase() : b.id.toUpperCase()}',
                                  style: const TextStyle(
                                    color: AppColors.textPrimary,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'Amount: ${_formatInr(b.totalAmount)}',
                                  style: const TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 13,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (b.isPaid)
                            const Row(
                              children: [
                                Icon(
                                  Icons.check_circle_outline,
                                  color: AppColors.success,
                                  size: 16,
                                ),
                                SizedBox(width: 6),
                                Text(
                                  'Paid',
                                  style: TextStyle(
                                    color: AppColors.success,
                                    fontWeight: FontWeight.w600,
                                    fontSize: 12.5,
                                  ),
                                ),
                              ],
                            )
                          else
                            ElevatedButton(
                              onPressed: () =>
                                  context.push('/booking-checkout/${b.id}'),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: Colors.black,
                                elevation: 0,
                              ),
                              child: const Text(
                                'Checkout',
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 12.5,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  )
                  .toList(),
            );
          },
        ),
      ],
    );
  }

  Widget _buildRunOfShowTab(EventModel event) {
    final scheduleArtifact = _findArtifact(
      (a) => a.type == 'schedule' || a.artifactId.startsWith('schedule-ros'),
      event: event,
    );
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 12,
          runSpacing: 10,
          children: [
            const Text(
              'Run of show',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            OutlinedButton.icon(
              onPressed: () => context.push(
                '/operations/live-ros',
                extra: {'eventId': event.eventId, 'eventTitle': event.title},
              ),
              icon: const Icon(Icons.live_tv_rounded, size: 16),
              label: const Text(
                'Open live ops deck',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
              ),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                minimumSize: const Size(0, 42),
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
        ),
        const SizedBox(height: 14),
        if (scheduleArtifact == null)
          _buildPanelMessage(
            icon: Icons.schedule_outlined,
            title: 'No run of show yet',
            body: 'Run the Event Planner to build the schedule and cue sheet for this event.',
          )
        else
          Container(
            width: double.infinity,
            padding: EdgeInsets.all(isDesktop ? 24 : 18),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  scheduleArtifact.title.isNotEmpty
                      ? scheduleArtifact.title
                      : 'Run of show & cue sheet',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                if (scheduleArtifact.summary.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    scheduleArtifact.summary,
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 13,
                      height: 1.45,
                    ),
                  ),
                ],
                const SizedBox(height: 14),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceLighter,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.glassBorder),
                  ),
                  child: SelectableText(
                    scheduleArtifact.content.isNotEmpty
                        ? scheduleArtifact.content
                        : scheduleArtifact.summary,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 12.5,
                      height: 1.55,
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                OutlinedButton.icon(
                  onPressed: () => ArtifactActionService.exportPdf(
                    context,
                    workflowId: _resolvedWorkflowId(event),
                    artifact: scheduleArtifact,
                    fallbackTitle: '${event.title} — Run of Show',
                    fallbackSummary: scheduleArtifact.summary,
                  ),
                  icon: const Icon(Icons.picture_as_pdf_rounded, size: 15),
                  label: const Text(
                    'Download PDF',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.textPrimary,
                    side: const BorderSide(color: AppColors.glassBorder),
                    minimumSize: const Size(0, 42),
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
            ),
          ),
      ],
    );
  }

  void _showClientSummarySheet(BuildContext context, EventModel event) {
    final reqs = event.requirements ?? {};
    final services =
        (reqs['requiredServices'] as List?)
            ?.map((e) => e.toString())
            .toList() ??
        const <String>[];
    final liveBomItems =
        _workflowSnapshot?.budgetBreakdown?.lineItems ?? const [];
    final hasBom = liveBomItems.isNotEmpty;
    final totalBom = liveBomItems.fold<int>(
      0,
      (sum, i) => sum + i.cost.round(),
    );
    final budget = event.budget;
    final cityLabel = _humanizeId(event.locationId);
    final city = cityLabel.isEmpty ? 'Location not set' : cityLabel;
    final dateStr = _formatDate(event.eventDate.toDate());
    final lifeSafetyArtifact = _findArtifact(
      (a) =>
          a.artifactId.startsWith('life-safety-egress') ||
          a.title.toLowerCase().contains('life-safety') ||
          a.title.toLowerCase().contains('egress'),
      event: event,
    );
    final lifeSafetyLabel = lifeSafetyArtifact == null
        ? 'Not generated yet'
        : (lifeSafetyArtifact.metadata['preliminaryScreeningPassed'] == true
              ? 'Preliminary screening passed'
              : 'Requires technical review');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 660),
          child: Container(
            margin: const EdgeInsets.only(top: 48),
            padding: const EdgeInsets.all(24),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
              border: Border(top: BorderSide(color: AppColors.glassBorder)),
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 36,
                      height: 4,
                      decoration: BoxDecoration(
                        color: AppColors.glassBorder,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'CLIENT PRESENTATION SUMMARY',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 1.2,
                        ),
                      ),
                      IconButton(
                        icon: const Icon(
                          Icons.close,
                          color: AppColors.textSecondary,
                          size: 20,
                        ),
                        onPressed: () => Navigator.of(ctx).pop(),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    event.title.isNotEmpty
                        ? event.title
                        : 'Event Production Brief',
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 22,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.4,
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Key Specs
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppColors.background,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    child: Column(
                      children: [
                        _buildSpecRow('Event Date', dateStr),
                        const Divider(color: AppColors.glassBorder, height: 20),
                        _buildSpecRow('City', city),
                        const Divider(color: AppColors.glassBorder, height: 20),
                        _buildSpecRow(
                          'Guest Capacity',
                          event.guestCount != null
                              ? '${event.guestCount} Guests'
                              : 'Not set',
                        ),
                        const Divider(color: AppColors.glassBorder, height: 20),
                        _buildSpecRow('Life-Safety Screening', lifeSafetyLabel),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Budget & BOM Summary
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppColors.background,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Budget & Production Estimate',
                          style: TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 12),
                        _buildSpecRow(
                          'Target Budget',
                          budget != null ? _formatInr(budget) : 'Not set',
                        ),
                        const Divider(color: AppColors.glassBorder, height: 20),
                        _buildSpecRow(
                          'Estimated Production BOM',
                          hasBom ? _formatInr(totalBom) : 'Not generated yet',
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Scope pills
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: services
                        .map(
                          (s) => Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.surfaceLighter,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: AppColors.glassBorder),
                            ),
                            child: Text(
                              s,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 12,
                              ),
                            ),
                          ),
                        )
                        .toList(),
                  ),
                  const SizedBox(height: 20),

                  // Live Bookings / Checkout Action
                  StreamBuilder<List<BookingModel>>(
                    stream: BookingsRepository.streamEventBookings(
                      event.eventId,
                    ),
                    builder: (context, snapshot) {
                      final bookings = snapshot.data ?? [];
                      BookingModel? unpaidBooking;
                      for (final b in bookings) {
                        if (!b.isPaid) {
                          unpaidBooking = b;
                          break;
                        }
                      }

                      final primaryLabel = unpaidBooking != null
                          ? 'Proceed to Checkout (${_formatInr(unpaidBooking.totalAmount)})'
                          : bookings.isNotEmpty
                          ? 'Open payment details'
                          : 'Review quotes & checkout';

                      return Row(
                        children: [
                          OutlinedButton.icon(
                            onPressed: () {
                              final summary =
                                  '${event.title}\nDate: $dateStr | City: $city | Guests: ${event.guestCount != null ? event.guestCount : "Not set"}\nTarget Budget: ${budget != null ? _formatInr(budget) : "Not set"}\nEstimated BOM: ${hasBom ? _formatInr(totalBom) : "Not generated yet"}\nScope: ${services.isEmpty ? "Not specified" : services.join(', ')}';
                              Clipboard.setData(ClipboardData(text: summary));
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text(
                                    'Client summary copied to clipboard.',
                                  ),
                                ),
                              );
                            },
                            icon: const Icon(Icons.copy_rounded, size: 15),
                            label: const Text('Copy Brief'),
                            style: OutlinedButton.styleFrom(
                              side: const BorderSide(
                                color: AppColors.glassBorder,
                              ),
                              foregroundColor: AppColors.textPrimary,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 14,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () {
                                Navigator.of(ctx).pop();
                                if (unpaidBooking != null) {
                                  context.push(
                                    '/booking-checkout/${unpaidBooking.id}',
                                  );
                                } else if (bookings.isNotEmpty) {
                                  context.push(
                                    '/booking-checkout/${bookings.first.id}',
                                  );
                                } else {
                                  final workflowId =
                                      event.conversationId ?? event.eventId;
                                  context.push(
                                    '/procurement/$workflowId',
                                    extra: {'eventName': event.title},
                                  );
                                }
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: Colors.black,
                                elevation: 0,
                                padding: const EdgeInsets.symmetric(
                                  vertical: 14,
                                ),
                              ),
                              child: Text(
                                primaryLabel,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13.5,
                                ),
                              ),
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildPanelMessage({
    required IconData icon,
    required String title,
    required String body,
    Widget? action,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 22),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        children: [
          Icon(icon, size: 30, color: AppColors.textSecondary),
          const SizedBox(height: 12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            body,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
              height: 1.45,
            ),
          ),
          if (action != null) ...[const SizedBox(height: 16), action],
        ],
      ),
    );
  }

  String _humanizeId(String? raw) {
    var value = (raw ?? '').trim();
    if (value.isEmpty) return '';
    if (!value.contains('_') && !value.contains('-') && value.length > 16) {
      return '';
    }
    const prefixes = ['loc_', 'cat_', 'venue_type_', 'vt_', 'evt_'];
    final lower = value.toLowerCase();
    for (final prefix in prefixes) {
      if (lower.startsWith(prefix)) {
        value = value.substring(prefix.length);
        break;
      }
    }
    value = value
        .replaceAll(RegExp(r'[_\-]+'), ' ')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
    if (value.isEmpty) return '';
    return value
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }

  String _titleCase(String input) {
    return input
        .split(' ')
        .where((s) => s.isNotEmpty)
        .map(
          (s) =>
              '${s[0].toUpperCase()}${s.length > 1 ? s.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }

  Widget _buildSpecRow(String label, String value) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Text(
            label,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
            ),
          ),
        ),
        const SizedBox(width: 12),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w600,
              fontSize: 13,
            ),
          ),
        ),
      ],
    );
  }
}
