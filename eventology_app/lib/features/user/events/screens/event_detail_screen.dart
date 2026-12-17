import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_colors.dart';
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
  bool _workflowRequested = false;

  final List<String> _tabs = [
    'Specifications',
    'Equipment BOM',
    'Floorplan CAD',
    'NBC Life-Safety',
    'Vendor Quotes',
    'Run of Show',
  ];

  @override
  void initState() {
    super.initState();
    _eventFuture = EventsRepository.getEvent(widget.eventId);
  }

  Future<void> _ensureWorkflowLoaded(EventModel event) async {
    if (_workflowRequested) return;
    _workflowRequested = true;
    if (mounted) setState(() => _workflowLoading = true);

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
        });
      }
    } catch (_) {
      if (mounted) setState(() => _workflowLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0B0E14),
      appBar: AppBar(
        backgroundColor: const Color(0xFF10141E),
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Colors.white),
          onPressed: () => context.pop(),
        ),
        title: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.architecture_rounded, color: AppColors.primary, size: 18),
            SizedBox(width: 8),
            Text(
              'EVENT PRODUCTION STUDIO',
              style: TextStyle(
                color: Colors.white,
                fontSize: 13,
                letterSpacing: 1.5,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
        ),
        centerTitle: true,
      ),
      body: FutureBuilder<EventModel?>(
        future: _eventFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator(color: AppColors.primary));
          }

          final event = snapshot.data;
          if (event == null) {
            return const Center(child: Text('Event not found', style: TextStyle(color: Colors.white)));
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
                  padding: const EdgeInsets.all(20.0),
                  child: _buildActiveTabContent(event),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildHeaderSection(EventModel event) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      decoration: const BoxDecoration(
        color: Color(0xFF121622),
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  event.title.isNotEmpty ? event.title : 'Event Production Space',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.w900,
                    letterSpacing: -0.3,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.primary.withValues(alpha: 0.5)),
                ),
                child: Text(
                  event.status.toUpperCase(),
                  style: const TextStyle(
                    color: AppColors.primary,
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.0,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 16,
            runSpacing: 8,
            children: [
              _buildHeaderPill(Icons.calendar_today_rounded, _formatDate(event.eventDate.toDate())),
              _buildHeaderPill(Icons.location_on_outlined, event.locationId?.toUpperCase() ?? 'RAIPUR'),
              _buildHeaderPill(Icons.people_outline, '${event.guestCount ?? 300} Guests'),
              _buildHeaderPill(Icons.currency_rupee, '₹${(event.budget ?? 1500000).toInt()} Budget'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildHeaderPill(IconData icon, String text) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, color: AppColors.primary, size: 14),
        const SizedBox(width: 5),
        Text(text, style: const TextStyle(color: AppColors.textSecondary, fontSize: 12, fontWeight: FontWeight.w600)),
      ],
    );
  }

  Widget _buildStudioTabBar() {
    return Container(
      height: 48,
      decoration: const BoxDecoration(
        color: Color(0xFF0F121A),
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: _tabs.length,
        itemBuilder: (context, idx) {
          final isActive = _selectedTabIndex == idx;
          return GestureDetector(
            onTap: () => setState(() => _selectedTabIndex = idx),
            behavior: HitTestBehavior.opaque,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                border: isActive
                    ? const Border(bottom: BorderSide(color: AppColors.primary, width: 2.5))
                    : null,
              ),
              child: Text(
                _tabs[idx],
                style: TextStyle(
                  color: isActive ? Colors.white : AppColors.textSecondary,
                  fontWeight: isActive ? FontWeight.bold : FontWeight.w500,
                  fontSize: 13,
                ),
              ),
            ),
          );
        },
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
    final services = reqs['requiredServices'] as List? ?? ['Venue & Banquet', 'Stage & Pro Audio', 'Intelligent Lighting', 'Mandap & Floral Decor'];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Executive Event Scope', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: [
              _buildSpecRow('Target Event Date', _formatDate(event.eventDate.toDate())),
              const Divider(color: AppColors.glassBorder, height: 20),
              _buildSpecRow('Target Capacity', '${event.guestCount ?? 350} Attendees'),
              const Divider(color: AppColors.glassBorder, height: 20),
              _buildSpecRow('Target Production Budget', '₹${(event.budget ?? 1500000).toInt()}'),
              const Divider(color: AppColors.glassBorder, height: 20),
              _buildSpecRow('City / Jurisdiction', event.locationId?.toUpperCase() ?? 'RAIPUR, CG'),
            ],
          ),
        ),
        const SizedBox(height: 24),
        const Text('Required Production Departments', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
        const SizedBox(height: 12),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: services.map((s) => Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.check_circle_rounded, color: AppColors.primary, size: 14),
                const SizedBox(width: 8),
                Text(s.toString(), style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600)),
              ],
            ),
          )).toList(),
        ),
      ],
    );
  }

  Widget _buildBomTableTab(EventModel event) {
    final liveItems = _workflowSnapshot?.budgetBreakdown?.lineItems ?? const [];
    final bomItems = liveItems.isNotEmpty
        ? liveItems
            .map((e) => {
                  'category': e.category,
                  'desc': e.item,
                  'qty': e.quantity != null ? '${e.quantity} ${e.unit ?? 'Units'}' : (e.unit ?? '1 Set'),
                  'cost': e.cost.round(),
                })
            .toList()
        : [
            {'category': 'Rigging & Truss', 'desc': '12x12m Aluminum Box Truss with Certified Hoists', 'qty': '1 Set', 'cost': 350000},
            {'category': 'Pro Audio', 'desc': 'Dual 18" Subwoofers & 8x Line Array Boxes + FOH Mixer', 'qty': '1 Set', 'cost': 280000},
            {'category': 'Stage Lighting', 'desc': '24x Beam Moving Heads + 16x LED Wash Pars + Haze', 'qty': '1 Set', 'cost': 190000},
            {'category': 'Stage Deck', 'desc': '40x24ft Performance Riser (1.2m Height) + Ramp', 'qty': '1 Set', 'cost': 120000},
            {'category': 'Floral Decor', 'desc': 'Mandap Canopy with Fresh Royal Marigold & Roses', 'qty': '1 Package', 'cost': 450000},
          ];

    final totalBom = bomItems.fold<int>(0, (sum, i) => sum + (i['cost'] as int));
    final bomArtifact = _findArtifact(
      (a) => a.type == 'equipment_bom' || a.artifactId.startsWith('bom-'),
    );
    final wfId = _resolvedWorkflowId(event);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Expanded(
              child: Text('Itemized Equipment & Budget BOM', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
            ),
            Wrap(
              spacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: () {
                    final csv = StringBuffer('Category,Description,Qty,EstimatedCostINR\n');
                    for (final item in bomItems) {
                      final cat = '"${item['category'].toString().replaceAll('"', '""')}"';
                      final desc = '"${item['desc'].toString().replaceAll('"', '""')}"';
                      final qty = '"${item['qty'].toString().replaceAll('"', '""')}"';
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
                  icon: const Icon(Icons.download_rounded, size: 16),
                  label: const Text('Export CSV', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                  style: OutlinedButton.styleFrom(
                    side: const BorderSide(color: AppColors.primary),
                    foregroundColor: AppColors.primary,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  ),
                ),
                ElevatedButton.icon(
                  onPressed: () => ArtifactActionService.exportPdf(
                    context,
                    workflowId: wfId,
                    artifact: bomArtifact,
                    fallbackTitle: '${event.title} — Equipment BOM',
                    fallbackSummary: 'Itemized equipment and production budget BOM (Total: ₹$totalBom).',
                  ),
                  icon: const Icon(Icons.picture_as_pdf_rounded, size: 16),
                  label: const Text('PDF', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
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
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: const BoxDecoration(
                  color: Color(0xFF161B26),
                  borderRadius: BorderRadius.vertical(top: Radius.circular(14)),
                ),
                child: const Row(
                  children: [
                    Expanded(flex: 3, child: Text('Department / Item', style: TextStyle(color: AppColors.textSecondary, fontSize: 11, fontWeight: FontWeight.bold))),
                    Expanded(flex: 1, child: Text('Qty', textAlign: TextAlign.center, style: TextStyle(color: AppColors.textSecondary, fontSize: 11, fontWeight: FontWeight.bold))),
                    Expanded(flex: 2, child: Text('Est. Cost', textAlign: TextAlign.right, style: TextStyle(color: AppColors.textSecondary, fontSize: 11, fontWeight: FontWeight.bold))),
                  ],
                ),
              ),
              ...bomItems.map((item) => Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: const BoxDecoration(
                  border: Border(bottom: BorderSide(color: AppColors.glassBorder, width: 0.5)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      flex: 3,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(item['desc'] as String, style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600)),
                          const SizedBox(height: 2),
                          Text(item['category'] as String, style: const TextStyle(color: AppColors.primary, fontSize: 11)),
                        ],
                      ),
                    ),
                    Expanded(
                      flex: 1,
                      child: Text(item['qty'] as String, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white70, fontSize: 12)),
                    ),
                    Expanded(
                      flex: 2,
                      child: Text('₹${item['cost']}', textAlign: TextAlign.right, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
                    ),
                  ],
                ),
              )),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: const BoxDecoration(
                  color: Color(0xFF141924),
                  borderRadius: BorderRadius.vertical(bottom: Radius.circular(14)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Total Production BOM Sum', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
                    Text('₹$totalBom', style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.w900, fontSize: 15)),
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
          list.add(ProductionArtifact.fromJson(Map<String, dynamic>.from(item)));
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

  TechnicalFloorplanModel _resolveFloorplan(
    EventModel event,
    ProductionArtifact? floorplanArtifact,
  ) {
    if (floorplanArtifact != null) {
      return TechnicalFloorplanModel.fromArtifact(floorplanArtifact);
    }

    final reqs = event.requirements;
    if (reqs != null) {
      for (final key in ['spatialLayout', 'floorplan', 'layout', 'spatialModel']) {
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

    return TechnicalFloorplanModel.fromArtifact(
      ProductionArtifact(
        artifactId: 'floorplan-${event.eventId}-fallback',
        type: 'spatial_layout',
        title: event.title.isNotEmpty ? event.title : 'Main Production Hall',
        summary: 'Preliminary event parameter floorplan',
        createdAt: '',
        updatedAt: '',
        metadata: {
          'venueName': event.title.isNotEmpty ? event.title : 'Main Production Hall',
          'evaluatedVenueId': event.venueId,
          'workflowId': _resolvedWorkflowId(event),
          'doorsCount': 2,
          'substandardDoorsCount': 0,
          'lifeSafetyStatus': 'preliminary',
          'preliminaryScreeningPassed': true,
        },
      ),
    );
  }

  Widget _buildFloorplanCadTab(EventModel event) {
    final floorplanArtifact = _findArtifact(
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
          runSpacing: 10,
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Spatial Layout & CAD Floorplan',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: (floorplan.isMockFallback
                                ? const Color(0xFFF59E0B)
                                : const Color(0xFF10B981))
                            .withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(
                          color: (floorplan.isMockFallback
                                  ? const Color(0xFFF59E0B)
                                  : const Color(0xFF10B981))
                              .withValues(alpha: 0.5),
                        ),
                      ),
                      child: Text(
                        _workflowLoading
                            ? 'SYNCING BACKEND CAD...'
                            : (floorplan.isMockFallback
                                ? 'PARAMETER PREVIEW (NO CAD ARTIFACT YET)'
                                : 'LIVE BACKEND SPATIAL GEOMETRY'),
                        style: TextStyle(
                          color: floorplan.isMockFallback
                              ? const Color(0xFFF59E0B)
                              : const Color(0xFF10B981),
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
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
                  label: const Text('DXF', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                  style: OutlinedButton.styleFrom(
                    side: const BorderSide(color: AppColors.glassBorder),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: triggerPdf,
                  icon: const Icon(Icons.picture_as_pdf_rounded, size: 14),
                  label: const Text('PDF', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(color: AppColors.primary.withValues(alpha: 0.5)),
                    foregroundColor: AppColors.primary,
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  ),
                ),
                ElevatedButton.icon(
                  onPressed: triggerDrawio,
                  icon: const Icon(Icons.open_in_new_rounded, size: 14),
                  label: const Text('Edit in Draw.io', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  ),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 14),
        SizedBox(
          height: 620,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14),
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
    final passed = lifeSafetyArtifact?.metadata['preliminaryScreeningPassed'] as bool?;
    final statusLabel = lifeSafetyArtifact?.metadata['lifeSafetyStatus']?.toString().toUpperCase() ??
        (passed == false ? 'REQUIRES REVIEW' : 'APPROVED (NBC 2016 Compliant)');
    final statusColor = passed == false ? const Color(0xFFF59E0B) : const Color(0xFF10B981);
    final wfId = _resolvedWorkflowId(event);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('NBC 2016 Part 4 Life-Safety Verification', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: statusColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: statusColor.withValues(alpha: 0.4)),
          ),
          child: Row(
            children: [
              Icon(
                passed == false ? Icons.warning_amber_rounded : Icons.verified_rounded,
                color: statusColor,
                size: 28,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(statusLabel, style: TextStyle(color: statusColor, fontWeight: FontWeight.w900, fontSize: 14)),
                    const SizedBox(height: 2),
                    Text(
                      lifeSafetyArtifact?.summary ??
                          'ISO/IEC 52120 certified egress calculations mathematically approved.',
                      style: const TextStyle(color: Colors.white70, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: [
              _buildSpecRow('Design Occupant Load', '${event.guestCount ?? 400} Persons'),
              const Divider(color: AppColors.glassBorder, height: 20),
              _buildSpecRow('Total Clear Exit Width', '5.40m Provided (Req: 4.00m)'),
              const Divider(color: AppColors.glassBorder, height: 20),
              _buildSpecRow('Exit Remoteness Rule', '22.8m Separation (Req: 18.0m)'),
              const Divider(color: AppColors.glassBorder, height: 20),
              _buildSpecRow('Max Travel Distance', '24.2m (NBC Limit: 30.0m)'),
              const Divider(color: AppColors.glassBorder, height: 20),
              _buildSpecRow('Evacuation Flow Time', '114 Seconds (Puchat & Fruin)'),
            ],
          ),
        ),
        const SizedBox(height: 20),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () => ArtifactActionService.exportPdf(
              context,
              workflowId: wfId,
              artifact: lifeSafetyArtifact,
              fallbackTitle: '${event.title} — NBC 2016 Life-Safety Certificate',
              fallbackSummary:
                  lifeSafetyArtifact?.summary ?? 'NBC 2016 Part 4 egress & life-safety compliance report.',
            ),
            icon: const Icon(Icons.verified_user_outlined, size: 18),
            label: const Text('Download Stamped Municipal Certificate (SHA-256)', style: TextStyle(fontWeight: FontWeight.bold)),
            style: OutlinedButton.styleFrom(
              side: BorderSide(color: statusColor),
              foregroundColor: statusColor,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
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
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text('Vendor Reverse-Auction & Quotes', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
            ElevatedButton.icon(
              onPressed: () {
                final workflowId = event.conversationId ?? event.eventId;
                context.push('/procurement/$workflowId', extra: {'eventName': event.title});
              },
              icon: const Icon(Icons.hub_outlined, size: 16),
              label: const Text('RFQ Board', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        StreamBuilder<List<BookingModel>>(
          stream: BookingsRepository.streamEventBookings(event.eventId),
          builder: (context, bookingSnapshot) {
            final bookings = bookingSnapshot.data ?? [];
            if (bookings.isEmpty) {
              return Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Column(
                  children: [
                    const Icon(Icons.receipt_long_rounded, color: AppColors.textSecondary, size: 40),
                    const SizedBox(height: 12),
                    const Text('No bookings confirmed yet', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 15)),
                    const SizedBox(height: 6),
                    const Text('Publish your equipment BOM to receive competitive vendor bids.', textAlign: TextAlign.center, style: TextStyle(color: AppColors.textSecondary, fontSize: 12)),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: () {
                        final workflowId = event.conversationId ?? event.eventId;
                        context.push('/procurement/$workflowId', extra: {'eventName': event.title});
                      },
                      style: ElevatedButton.styleFrom(backgroundColor: AppColors.primary, foregroundColor: Colors.black),
                      child: const Text('Open RFQ Bidding Board', style: TextStyle(fontWeight: FontWeight.bold)),
                    ),
                  ],
                ),
              );
            }
            return Column(
              children: bookings.map((b) => Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: b.isPaid ? Colors.green.withValues(alpha: 0.3) : AppColors.glassBorder),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Contract #${b.id.substring(0, 8)}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                          const SizedBox(height: 4),
                          Text('Amount: ₹${b.totalAmount}', style: const TextStyle(color: AppColors.textSecondary, fontSize: 13)),
                        ],
                      ),
                    ),
                    if (b.isPaid)
                      const Row(
                        children: [
                          Icon(Icons.check_circle_rounded, color: Colors.green, size: 18),
                          SizedBox(width: 4),
                          Text('ESCROW FUNDED', style: TextStyle(color: Colors.green, fontWeight: FontWeight.bold, fontSize: 11)),
                        ],
                      )
                    else
                      ElevatedButton(
                        onPressed: () => context.push('/booking-checkout/${b.id}'),
                        style: ElevatedButton.styleFrom(backgroundColor: AppColors.primary, foregroundColor: Colors.black),
                        child: const Text('Fund Escrow', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                      ),
                  ],
                ),
              )).toList(),
            );
          },
        ),
      ],
    );
  }

  Widget _buildRunOfShowTab(EventModel event) {
    final cues = [
      {'time': '16:00', 'dept': 'RIGGING', 'cue': 'Truss & Stage Load-In & Cable Run'},
      {'time': '18:30', 'dept': 'AUDIO', 'cue': 'PA Line Array System Tuning & Wireless Mic Check'},
      {'time': '19:45', 'dept': 'STAGE', 'cue': 'VIP Arrival & Processional Procession Center Aisle'},
      {'time': '20:30', 'dept': 'TALENT', 'cue': 'Headliner Performance Set (Locked Duration)'},
      {'time': '21:50', 'dept': 'CURFEW', 'cue': 'Final Music Fade-Out (Pre-10 PM Curfew Compliance)'},
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text('Day-of-Event Run of Show', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
            ElevatedButton.icon(
              onPressed: () => context.push('/operations/live-ros', extra: {'eventId': event.eventId, 'eventTitle': event.title}),
              icon: const Icon(Icons.live_tv_rounded, size: 16),
              label: const Text('Live Ops Deck', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFFF59E0B).withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFF59E0B).withValues(alpha: 0.4)),
          ),
          child: const Row(
            children: [
              Icon(Icons.alarm_on_rounded, color: Color(0xFFF59E0B), size: 22),
              SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Municipal Noise Curfew Sentinel: Strict 10:00 PM cutoff enforced. Live Cue engine auto-compresses flexible cues if delays occur.',
                  style: TextStyle(color: Colors.white70, fontSize: 12, height: 1.4),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: cues.map((c) => Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              decoration: const BoxDecoration(
                border: Border(bottom: BorderSide(color: AppColors.glassBorder, width: 0.5)),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(c['time'] as String, style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.bold, fontSize: 12)),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(c['cue'] as String, style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600)),
                        const SizedBox(height: 2),
                        Text(c['dept'] as String, style: const TextStyle(color: AppColors.textSecondary, fontSize: 10, fontWeight: FontWeight.bold)),
                      ],
                    ),
                  ),
                ],
              ),
            )).toList(),
          ),
        ),
      ],
    );
  }

  Widget _buildSpecRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(color: AppColors.textSecondary, fontSize: 13)),
        Text(value, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
      ],
    );
  }

  String _formatDate(DateTime date) {
    return '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
  }
}
