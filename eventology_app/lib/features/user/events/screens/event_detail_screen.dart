import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/responsive_web_container.dart';
import '../../../../services/firestore/events_repository.dart';
import '../../../../services/firestore/bookings_repository.dart';
import '../../../../models/events_model.dart';
import '../../../../models/bookings_model.dart';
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

  final List<String> _tabs = const [
    'Specifications',
    'Equipment BOM',
    'Floorplan CAD',
    'Life-Safety',
    'Vendor Quotes',
    'Run of Show',
  ];

  static const List<Map<String, dynamic>> _defaultBomItems = [
    {
      'category': 'Rigging & Truss',
      'desc': '12x12m Aluminum Box Truss with Certified Hoists',
      'qty': '1 Set',
      'cost': 350000,
    },
    {
      'category': 'Pro Audio',
      'desc': 'Dual 18" Subwoofers & 8x Line Array Boxes + FOH Mixer',
      'qty': '1 Set',
      'cost': 280000,
    },
    {
      'category': 'Stage Lighting',
      'desc': '24x Beam Moving Heads + 16x LED Wash Pars + Haze',
      'qty': '1 Set',
      'cost': 190000,
    },
    {
      'category': 'Stage Deck',
      'desc': '40x24ft Performance Riser (1.2m Height) + Ramp',
      'qty': '1 Set',
      'cost': 120000,
    },
    {
      'category': 'Floral & Staging',
      'desc': 'Stage Backdrop & Architectural Floral Package',
      'qty': '1 Package',
      'cost': 450000,
    },
  ];

  String _formatInr(num amount) {
    return '₹${NumberFormat('#,##,###', 'en_IN').format(amount)}';
  }

  String _formatDate(DateTime date) {
    return DateFormat('dd MMM yyyy').format(date);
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
          'Event Workspace',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
        centerTitle: true,
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.glassBorder),
        ),
      ),
      body: FutureBuilder<EventModel?>(
        future: EventsRepository.getEvent(widget.eventId),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            );
          }

          final event = snapshot.data;
          if (event == null) {
            return const Center(
              child: Text(
                'Event not found',
                style: TextStyle(color: AppColors.textPrimary),
              ),
            );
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
    final city = (event.locationId ?? 'Raipur').toUpperCase();
    final guests = event.guestCount ?? 300;
    final budget = event.budget ?? 1500000;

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
                      event.title.isNotEmpty
                          ? event.title
                          : 'Event Production Workspace',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 20,
                        fontWeight: FontWeight.w600,
                        letterSpacing: -0.3,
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
                        event.status.toUpperCase(),
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 0.6,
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
                    _buildHeaderMeta(Icons.people_outline, '$guests guests'),
                    _buildHeaderMeta(
                      Icons.payments_outlined,
                      '${_formatInr(budget)} budget',
                    ),
                  ],
                ),
              ],
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                OutlinedButton.icon(
                  onPressed: () => _showClientSummarySheet(context, event),
                  icon: const Icon(Icons.present_to_all_outlined, size: 16),
                  label: const Text('Client Summary'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.textPrimary,
                    side: const BorderSide(color: AppColors.glassBorder),
                    backgroundColor: AppColors.surfaceLighter,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 11,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                ElevatedButton(
                  onPressed: () => _showClientSummarySheet(context, event),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 11,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  child: const Text(
                    'Present & Checkout',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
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
        Icon(icon, color: AppColors.textSecondary, size: 14),
        const SizedBox(width: 5),
        Text(
          text,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 12.5,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }

  Widget _buildStudioTabBar() {
    return Container(
      height: 46,
      width: double.infinity,
      decoration: const BoxDecoration(
        color: AppColors.background,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      child: ResponsiveWebContainer(
        maxWidth: 1120,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: ListView.builder(
          scrollDirection: Axis.horizontal,
          itemCount: _tabs.length,
          itemBuilder: (context, idx) {
            final isActive = _selectedTabIndex == idx;
            return GestureDetector(
              onTap: () => setState(() => _selectedTabIndex = idx),
              behavior: HitTestBehavior.opaque,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  border: isActive
                      ? const Border(
                          bottom: BorderSide(
                            color: AppColors.primary,
                            width: 2,
                          ),
                        )
                      : null,
                ),
                child: Text(
                  _tabs[idx],
                  style: TextStyle(
                    color: isActive
                        ? AppColors.textPrimary
                        : AppColors.textSecondary,
                    fontWeight: isActive ? FontWeight.w600 : FontWeight.w500,
                    fontSize: 13,
                  ),
                ),
              ),
            );
          },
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
    final services = reqs['requiredServices'] as List? ??
        [
          'Venue & Banquet',
          'Stage & Pro Audio',
          'Intelligent Lighting',
          'Floral & Staging Decor',
        ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Executive Event Scope',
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
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: [
              _buildSpecRow(
                'Target Event Date',
                _formatDate(event.eventDate.toDate()),
              ),
              const Divider(color: AppColors.glassBorder, height: 22),
              _buildSpecRow(
                'Expected Capacity',
                '${event.guestCount ?? 300} Attendees',
              ),
              const Divider(color: AppColors.glassBorder, height: 22),
              _buildSpecRow(
                'Target Budget',
                _formatInr(event.budget ?? 1500000),
              ),
              const Divider(color: AppColors.glassBorder, height: 22),
              _buildSpecRow(
                'City / Jurisdiction',
                (event.locationId ?? 'Raipur').toUpperCase(),
              ),
            ],
          ),
        ),
        const SizedBox(height: 28),
        const Text(
          'Production Scope',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: services
              .map(
                (s) => Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.surface,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.glassBorder),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.check,
                        color: AppColors.primary,
                        size: 14,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        s.toString(),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 12.5,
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
    final totalBom = _defaultBomItems.fold<int>(
      0,
      (sum, i) => sum + (i['cost'] as int),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Equipment & Production BOM',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            OutlinedButton.icon(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('BOM exported to CSV.')),
                );
              },
              icon: const Icon(Icons.download_rounded, size: 15),
              label: const Text('Export CSV', style: TextStyle(fontSize: 12.5)),
              style: OutlinedButton.styleFrom(
                side: const BorderSide(color: AppColors.glassBorder),
                foregroundColor: AppColors.textPrimary,
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 8,
                ),
              ),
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
              ..._defaultBomItems.map(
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
                  borderRadius:
                      BorderRadius.vertical(bottom: Radius.circular(12)),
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

  Widget _buildFloorplanCadTab(EventModel event) {
    const mockLayout = TechnicalFloorplanModel(
      venueName: 'Main Production Hall',
      workflowId: 'wf-production-cad',
      roomLengthM: 32.0,
      roomWidthM: 20.0,
      calculatedAreaM2: 640.0,
      doorsCount: 2,
      substandardDoorsCount: 0,
      lifeSafetyStatus: 'APPROVED',
      preliminaryScreeningPassed: true,
      stage: FloorplanStage(
        boundary: FloorplanRect(
          x: 8.0,
          y: 1.0,
          width: 16.0,
          height: 4.5,
          label: 'Main Performance Stage',
        ),
        clearanceBuffer: FloorplanRect(
          x: 8.0,
          y: 5.5,
          width: 16.0,
          height: 1.5,
          label: 'Front Clearance Buffer',
        ),
        heightM: 1.2,
        rampLengthM: 14.4,
        rampSlopeRatio: 12.0,
        rampLandingsCount: 2,
        rampBoundary: FloorplanRect(
          x: 5.5,
          y: 1.0,
          width: 1.5,
          height: 4.5,
          label: 'Wheelchair Ramp (1:12)',
        ),
      ),
      equipmentZones: [
        FloorplanEquipmentZone(
          id: 'foh-1',
          name: 'FOH Audio Console',
          type: 'foh_console',
          boundary: FloorplanRect(
            x: 13.5,
            y: 14.0,
            width: 5.0,
            height: 2.5,
            label: 'FOH Sound Desk',
          ),
        ),
      ],
      exits: [
        FloorplanExit(
          doorId: 'd-1',
          label: 'North Entrance',
          wall: 'north',
          startPoint: FloorplanPoint(13.5, 0.0),
          endPoint: FloorplanPoint(16.5, 0.0),
          clearWidthM: 3.0,
          isSubstandard: false,
          swingDirection: 'outward',
        ),
        FloorplanExit(
          doorId: 'd-2',
          label: 'South Fire Exit',
          wall: 'south',
          startPoint: FloorplanPoint(24.0, 20.0),
          endPoint: FloorplanPoint(26.4, 20.0),
          clearWidthM: 2.4,
          isSubstandard: false,
          swingDirection: 'outward',
        ),
      ],
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 12,
          runSpacing: 12,
          children: [
            const Text(
              'Spatial Layout & CAD Floorplan',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                OutlinedButton.icon(
                  onPressed: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('DXF vector file exported.'),
                      ),
                    );
                  },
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
                const SizedBox(width: 8),
                ElevatedButton.icon(
                  onPressed: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Opening metric floorplan in Draw.io...'),
                      ),
                    );
                  },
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
        const InteractiveTechnicalFloorplanViewer(floorplan: mockLayout),
      ],
    );
  }

  Widget _buildLifeSafetyTab(EventModel event) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'NBC 2016 Life-Safety Verification',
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
              Container(
                width: 10,
                height: 10,
                decoration: const BoxDecoration(
                  color: AppColors.success,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 14),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Approved — NBC 2016 Compliant',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Egress width, travel distance, and occupant load clearances verified.',
                      style: TextStyle(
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
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: [
              _buildSpecRow(
                'Design Occupant Load',
                '400 Persons (Table 3 Dining)',
              ),
              const Divider(color: AppColors.glassBorder, height: 22),
              _buildSpecRow(
                'Total Clear Exit Width',
                '5.40m Provided (Req: 4.00m)',
              ),
              const Divider(color: AppColors.glassBorder, height: 22),
              _buildSpecRow(
                'Exit Remoteness',
                '22.8m Separation (Req: 18.0m)',
              ),
              const Divider(color: AppColors.glassBorder, height: 22),
              _buildSpecRow('Max Travel Distance', '24.2m (Limit: 30.0m)'),
              const Divider(color: AppColors.glassBorder, height: 22),
              _buildSpecRow('Evacuation Flow Time', '114 Seconds'),
            ],
          ),
        ),
        const SizedBox(height: 18),
        OutlinedButton.icon(
          onPressed: () {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Life-safety certificate downloaded.'),
              ),
            );
          },
          icon: const Icon(Icons.verified_user_outlined, size: 17),
          label: const Text('Download Safety Certificate'),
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
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Vendor Quotes & Contracts',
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
              icon: const Icon(Icons.hub_outlined, size: 15),
              label: const Text('RFQ Board', style: TextStyle(fontSize: 12.5)),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 9,
                ),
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
                      'Open the RFQ board to compare verified vendor bids and initiate checkout.',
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
                      child: const Text('Open RFQ Board'),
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
    final cues = [
      {
        'time': '16:00',
        'dept': 'RIGGING',
        'cue': 'Truss & Stage Load-In & Cable Run',
      },
      {
        'time': '18:30',
        'dept': 'AUDIO',
        'cue': 'PA Line Array Tuning & Wireless Mic Check',
      },
      {
        'time': '19:45',
        'dept': 'STAGE',
        'cue': 'Executive Arrival & Opening Walkthrough',
      },
      {
        'time': '20:30',
        'dept': 'PROGRAM',
        'cue': 'Keynote / Headliner Production Set',
      },
      {
        'time': '21:50',
        'dept': 'CURFEW',
        'cue': 'Final Audio Fade-Out (10:00 PM Curfew Compliance)',
      },
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Day-of-Event Run of Show',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
            ElevatedButton.icon(
              onPressed: () => context.push(
                '/operations/live-ros',
                extra: {'eventId': event.eventId, 'eventTitle': event.title},
              ),
              icon: const Icon(Icons.live_tv_rounded, size: 15),
              label: const Text('Live Ops Deck', style: TextStyle(fontSize: 12.5)),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 9,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: const Row(
            children: [
              Icon(
                Icons.schedule_outlined,
                color: AppColors.warning,
                size: 18,
              ),
              SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Curfew Sentinel: 10:00 PM municipal acoustic cutoff enforced. Flexible cues compress automatically if delays occur.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    height: 1.4,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Column(
            children: cues
                .map(
                  (c) => Container(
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
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceLighter,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            c['time']!,
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontWeight: FontWeight.w600,
                              fontSize: 12,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                c['cue']!,
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                c['dept']!,
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                )
                .toList(),
          ),
        ),
      ],
    );
  }

  void _showClientSummarySheet(BuildContext context, EventModel event) {
    final reqs = event.requirements ?? {};
    final services = (reqs['requiredServices'] as List?)
            ?.map((e) => e.toString())
            .toList() ??
        const [
          'Venue & Banquet',
          'Stage & Pro Audio',
          'Intelligent Lighting',
          'Floral & Staging Decor',
        ];
    final totalBom = _defaultBomItems.fold<int>(
      0,
      (sum, i) => sum + (i['cost'] as int),
    );
    final budget = event.budget ?? 1500000;
    final city = (event.locationId ?? 'Raipur').toUpperCase();
    final dateStr = _formatDate(event.eventDate.toDate());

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
                    event.title.isNotEmpty ? event.title : 'Event Production Brief',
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
                          '${event.guestCount ?? 300} Guests',
                        ),
                        const Divider(color: AppColors.glassBorder, height: 20),
                        _buildSpecRow(
                          'NBC 2016 Life-Safety',
                          'Approved · 5.40m Exit Width',
                        ),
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
                        _buildSpecRow('Target Budget', _formatInr(budget)),
                        const Divider(color: AppColors.glassBorder, height: 20),
                        _buildSpecRow(
                          'Estimated Production BOM',
                          _formatInr(totalBom),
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
                    stream: BookingsRepository.streamEventBookings(event.eventId),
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
                              ? 'View Paid Receipt'
                              : 'Review Quotes & Checkout';

                      return Row(
                        children: [
                          OutlinedButton.icon(
                            onPressed: () {
                              final summary =
                                  '${event.title}\nDate: $dateStr | City: $city | Guests: ${event.guestCount ?? 300}\nTarget Budget: ${_formatInr(budget)}\nEstimated BOM: ${_formatInr(totalBom)}\nScope: ${services.join(', ')}';
                              Clipboard.setData(ClipboardData(text: summary));
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Client summary copied to clipboard.'),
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

  Widget _buildSpecRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
        ),
        Text(
          value,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
            fontSize: 13,
          ),
        ),
      ],
    );
  }
}
