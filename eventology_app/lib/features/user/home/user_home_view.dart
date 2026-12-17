import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../core/widgets/web_footer.dart';
import '../../../core/widgets/web_nav_bar.dart';
import '../../../models/events_model.dart';
import '../../../models/vendor_model.dart';
import '../../../models/venue_model.dart';
import '../../../services/auth_state_notifier.dart';
import '../../../services/client_mode_notifier.dart';
import '../../../services/firestore/catalog_repository.dart';
import '../../../services/firestore/events_repository.dart';
import '../events/widgets/create_event_sheet.dart';
import '../ai/widgets/floating_ai_concierge.dart';
import '../shell/user_shell_screen.dart';

class UserHomeView extends StatefulWidget {
  final bool showFloatingChat;

  const UserHomeView({super.key, this.showFloatingChat = false});

  @override
  State<UserHomeView> createState() => _UserHomeViewState();
}

class _UserHomeViewState extends State<UserHomeView> {
  String _selectedEventType = 'Corporate Summit';
  String _selectedCity = 'Raipur';
  DateTime _selectedDate = DateTime.now().add(const Duration(days: 30));
  int _guestCount = 250;

  static const List<String> _eventTypes = [
    'Corporate Summit',
    'Executive Offsite',
    'Product Launch',
    'Conference',
    'Reception Gala',
    'Wedding',
  ];

  static const List<String> _cities = [
    'Raipur',
    'Mumbai',
    'Delhi-NCR',
    'Bengaluru',
    'Jaipur',
  ];

  static const List<int> _guestOptions = [100, 250, 500, 1000, 1500];

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 730)),
      builder: (context, child) {
        return Theme(
          data: ThemeData.dark().copyWith(
            colorScheme: const ColorScheme.dark(
              primary: AppColors.primary,
              onPrimary: Colors.black,
              surface: AppColors.surface,
              onSurface: AppColors.textPrimary,
            ),
          ),
          child: child!,
        );
      },
    );
    if (picked != null && mounted) {
      setState(() => _selectedDate = picked);
    }
  }

  void _openCreateWithBrief() {
    CreateEventSheet.show(
      context,
      initialEventType: _selectedEventType,
      initialCity: _selectedCity,
      initialDate: _selectedDate,
      initialGuestCount: _guestCount,
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;
    final hasShell = UserShellScreen.maybeOf(context) != null;

    final scaffold = Scaffold(
      backgroundColor: AppColors.background,
      appBar: isDesktop
          ? (hasShell ? null : const WebNavBar(currentIndex: 0))
          : _buildMobileAppBar(),
      body: SingleChildScrollView(
        padding: EdgeInsets.only(bottom: isDesktop ? 0 : 96),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ResponsiveWebContainer(
              maxWidth: 1240,
              padding: EdgeInsets.symmetric(
                horizontal: isDesktop ? 32 : 20,
                vertical: isDesktop ? 40 : 20,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildHeader(isDesktop),
                  const SizedBox(height: 24),
                  _buildBriefBar(isDesktop),
                  const SizedBox(height: 36),
                  _buildActiveEventsStrip(isDesktop),
                  _buildCuratedVenuesSection(isDesktop),
                  const SizedBox(height: 44),
                  _buildProductionCrewsSection(isDesktop),
                  const SizedBox(height: 48),
                ],
              ),
            ),
            if (isDesktop) const WebFooter(),
          ],
        ),
      ),
    );

    if (!widget.showFloatingChat) {
      return scaffold;
    }

    return Stack(
      children: [
        scaffold,
        const FloatingAiConcierge(),
      ],
    );
  }

  PreferredSizeWidget _buildMobileAppBar() {
    return AppBar(
      backgroundColor: AppColors.background,
      elevation: 0,
      centerTitle: false,
      titleSpacing: 20,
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
          const SizedBox(width: 8),
          const Text(
            'EVENTOLOGY',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 14,
              fontWeight: FontWeight.w600,
              letterSpacing: 2.0,
            ),
          ),
        ],
      ),
      actions: [
        ListenableBuilder(
          listenable: clientModeNotifier,
          builder: (context, _) {
            final isClientMode = clientModeNotifier.isClientMode;
            return TextButton(
              onPressed: clientModeNotifier.toggle,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(
                      color: isClientMode
                          ? AppColors.primary
                          : AppColors.textSecondary,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    isClientMode ? 'Client Mode' : 'Present',
                    style: TextStyle(
                      color: isClientMode
                          ? AppColors.textPrimary
                          : AppColors.textSecondary,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            );
          },
        ),
        IconButton(
          icon: const Icon(
            Icons.search_rounded,
            color: AppColors.textSecondary,
            size: 20,
          ),
          onPressed: () => context.push('/venues'),
        ),
        const SizedBox(width: 8),
      ],
      bottom: const PreferredSize(
        preferredSize: Size.fromHeight(1),
        child: Divider(height: 1, color: AppColors.glassBorder),
      ),
    );
  }

  Widget _buildHeader(bool isDesktop) {
    final plannerAction = OutlinedButton.icon(
      onPressed: () => context.go('/planner'),
      icon: const Icon(
        Icons.tune_rounded,
        size: 15,
        color: AppColors.primary,
      ),
      label: const Text(
        '5-Step Planner',
        style: TextStyle(
          color: AppColors.textPrimary,
          fontSize: 13,
          fontWeight: FontWeight.w500,
        ),
      ),
      style: OutlinedButton.styleFrom(
        backgroundColor: AppColors.surface,
        side: const BorderSide(color: AppColors.glassBorder),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
        ),
      ),
    );

    if (isDesktop) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Production Workspace',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 28,
                    fontWeight: FontWeight.w600,
                    letterSpacing: -0.5,
                  ),
                ),
                SizedBox(height: 6),
                Text(
                  'Configure an event brief, inspect verified venues and crews, and present client-ready budgets.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 14,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 20),
          plannerAction,
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Production Workspace',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 22,
            fontWeight: FontWeight.w600,
            letterSpacing: -0.5,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Configure an event brief, inspect verified venues and crews, and present client-ready budgets.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 14,
            height: 1.5,
          ),
        ),
        const SizedBox(height: 14),
        plannerAction,
      ],
    );
  }

  Widget _buildBriefBar(bool isDesktop) {
    final dateLabel = DateFormat('dd MMM yyyy').format(_selectedDate);

    final fields = [
      _BriefField(
        label: 'Event Type',
        child: DropdownButtonHideUnderline(
          child: DropdownButton<String>(
            value: _selectedEventType,
            dropdownColor: AppColors.surfaceLighter,
            isDense: true,
            isExpanded: true,
            icon: const Icon(
              Icons.keyboard_arrow_down,
              color: AppColors.textSecondary,
              size: 16,
            ),
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13.5,
              fontWeight: FontWeight.w500,
            ),
            items: _eventTypes
                .map((t) => DropdownMenuItem(value: t, child: Text(t)))
                .toList(),
            onChanged: (val) {
              if (val != null) setState(() => _selectedEventType = val);
            },
          ),
        ),
      ),
      _BriefField(
        label: 'City',
        child: DropdownButtonHideUnderline(
          child: DropdownButton<String>(
            value: _selectedCity,
            dropdownColor: AppColors.surfaceLighter,
            isDense: true,
            isExpanded: true,
            icon: const Icon(
              Icons.keyboard_arrow_down,
              color: AppColors.textSecondary,
              size: 16,
            ),
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13.5,
              fontWeight: FontWeight.w500,
            ),
            items: _cities
                .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                .toList(),
            onChanged: (val) {
              if (val != null) setState(() => _selectedCity = val);
            },
          ),
        ),
      ),
      _BriefField(
        label: 'Date',
        child: InkWell(
          onTap: _pickDate,
          borderRadius: BorderRadius.circular(6),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                dateLabel,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const Icon(
                Icons.calendar_today_outlined,
                color: AppColors.textSecondary,
                size: 14,
              ),
            ],
          ),
        ),
      ),
      _BriefField(
        label: 'Guests',
        child: DropdownButtonHideUnderline(
          child: DropdownButton<int>(
            value: _guestCount,
            dropdownColor: AppColors.surfaceLighter,
            isDense: true,
            isExpanded: true,
            icon: const Icon(
              Icons.keyboard_arrow_down,
              color: AppColors.textSecondary,
              size: 16,
            ),
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13.5,
              fontWeight: FontWeight.w500,
            ),
            items: _guestOptions
                .map((g) => DropdownMenuItem(value: g, child: Text('$g guests')))
                .toList(),
            onChanged: (val) {
              if (val != null) setState(() => _guestCount = val);
            },
          ),
        ),
      ),
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: isDesktop
          ? Row(
              children: [
                for (int i = 0; i < fields.length; i++) ...[
                  Expanded(child: fields[i]),
                  if (i < fields.length - 1)
                    Container(
                      height: 34,
                      width: 1,
                      margin: const EdgeInsets.symmetric(horizontal: 14),
                      color: AppColors.glassBorder,
                    ),
                ],
                const SizedBox(width: 16),
                ElevatedButton(
                  onPressed: _openCreateWithBrief,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 14,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  child: const Text(
                    'Create Event',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(child: fields[0]),
                    const SizedBox(width: 12),
                    Expanded(child: fields[1]),
                  ],
                ),
                const Divider(height: 24, color: AppColors.glassBorder),
                Row(
                  children: [
                    Expanded(child: fields[2]),
                    const SizedBox(width: 12),
                    Expanded(child: fields[3]),
                  ],
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: _openCreateWithBrief,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 13),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  child: const Text(
                    'Create Event Brief',
                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
    );
  }

  Widget _buildActiveEventsStrip(bool isDesktop) {
    return ListenableBuilder(
      listenable: authStateNotifier,
      builder: (context, _) {
        final userId = authStateNotifier.userId;
        if (!authStateNotifier.isAuthenticated || userId == null) {
          return const SizedBox.shrink();
        }

        return StreamBuilder<List<EventModel>>(
          stream: EventsRepository.streamUserEvents(userId),
          builder: (context, snapshot) {
            final events = snapshot.data ?? [];
            if (events.isEmpty) {
              return const SizedBox.shrink();
            }

            final visible = events.take(3).toList();

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _SectionHeader(
                  title: 'Active Client Events',
                  actionLabel: 'All events',
                  onAction: () => context.push('/my-events'),
                ),
                const SizedBox(height: 14),
                if (isDesktop)
                  Row(
                    children: [
                      for (int i = 0; i < visible.length; i++) ...[
                        Expanded(child: _buildEventStripCard(visible[i])),
                        if (i < visible.length - 1) const SizedBox(width: 16),
                      ],
                      for (int i = visible.length; i < 3; i++) ...[
                        const SizedBox(width: 16),
                        const Expanded(child: SizedBox.shrink()),
                      ],
                    ],
                  )
                else
                  Column(
                    children: visible
                        .map(
                          (e) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: _buildEventStripCard(e),
                          ),
                        )
                        .toList(),
                  ),
                const SizedBox(height: 40),
              ],
            );
          },
        );
      },
    );
  }

  Widget _buildEventStripCard(EventModel event) {
    final dateStr = DateFormat('dd MMM yyyy').format(event.eventDate.toDate());
    final city = (event.locationId ?? 'Raipur').toUpperCase();
    final guests = event.guestCount ?? 250;

    return InkWell(
      onTap: () => context.push('/my-events/${event.eventId}'),
      borderRadius: BorderRadius.circular(12),
      child: Container(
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
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          event.title.isNotEmpty
                              ? event.title
                              : 'Untitled Event',
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 14.5,
                            fontWeight: FontWeight.w600,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.surfaceLighter,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          event.status.toUpperCase(),
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.5,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '$dateStr · $city · $guests guests',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            const Icon(
              Icons.arrow_forward_rounded,
              color: AppColors.textSecondary,
              size: 16,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCuratedVenuesSection(bool isDesktop) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _SectionHeader(
          title: 'Curated Venues',
          actionLabel: 'View all',
          onAction: () => context.push('/venues'),
        ),
        const SizedBox(height: 16),
        StreamBuilder<List<VenueModel>>(
          stream: CatalogRepository.streamFeaturedVenues(limit: 3),
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return _buildLoadingRow(isDesktop);
            }
            final venues = snapshot.data ?? [];
            final displayVenues =
                venues.isNotEmpty ? venues : [_placeholderVenue()];

            return _buildResponsiveThreeColGrid(
              isDesktop: isDesktop,
              children: displayVenues
                  .map((v) => _buildMinimalVenueCard(v))
                  .toList(),
            );
          },
        ),
      ],
    );
  }

  Widget _buildProductionCrewsSection(bool isDesktop) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _SectionHeader(
          title: 'Production Crews',
          actionLabel: 'View all',
          onAction: () => context.push('/vendors'),
        ),
        const SizedBox(height: 16),
        StreamBuilder<List<VendorModel>>(
          stream: CatalogRepository.streamFeaturedVendors(limit: 3),
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return _buildLoadingRow(isDesktop);
            }
            final vendors = snapshot.data ?? [];
            if (vendors.isEmpty) {
              return _buildEmptyCard(
                'No production crews available in this city yet.',
                Icons.groups_outlined,
              );
            }

            return _buildResponsiveThreeColGrid(
              isDesktop: isDesktop,
              children:
                  vendors.map((v) => _buildMinimalVendorCard(v)).toList(),
            );
          },
        ),
      ],
    );
  }

  Widget _buildResponsiveThreeColGrid({
    required bool isDesktop,
    required List<Widget> children,
  }) {
    if (!isDesktop) {
      return Column(
        children: children
            .map(
              (c) => Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: c,
              ),
            )
            .toList(),
      );
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (int i = 0; i < 3; i++) ...[
          Expanded(
            child: i < children.length ? children[i] : const SizedBox.shrink(),
          ),
          if (i < 2) const SizedBox(width: 20),
        ],
      ],
    );
  }

  Widget _buildMinimalVenueCard(VenueModel venue) {
    final image = venue.images.isNotEmpty ? venue.images.first : null;
    final cityLabel = venue.locationId.isNotEmpty
        ? _titleCase(venue.locationId)
        : _selectedCity;
    final rateLabel = venue.priceFrom != null
        ? 'From ₹${NumberFormat('#,##,###', 'en_IN').format(venue.priceFrom)} / day'
        : 'Custom quote';

    return InkWell(
      onTap: () => context.push('/venues/${venue.venueId}'),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.glassBorder),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              height: 164,
              width: double.infinity,
              color: AppColors.surfaceLighter,
              child: image != null
                  ? Image.network(
                      image,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => const Center(
                        child: Icon(
                          Icons.apartment_outlined,
                          color: AppColors.textSecondary,
                          size: 28,
                        ),
                      ),
                    )
                  : const Center(
                      child: Icon(
                        Icons.apartment_outlined,
                        color: AppColors.textSecondary,
                        size: 28,
                      ),
                    ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          venue.name,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (venue.verified) ...[
                        const SizedBox(width: 8),
                        const Tooltip(
                          message: 'Verified Venue',
                          child: _VerifiedDot(),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '$cityLabel · ${venue.capacity} guests',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 12),
                  const Divider(height: 1, color: AppColors.glassBorder),
                  const SizedBox(height: 12),
                  Text(
                    rateLabel,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMinimalVendorCard(VendorModel vendor) {
    final image =
        (vendor.portfolioImages != null && vendor.portfolioImages!.isNotEmpty)
            ? vendor.portfolioImages!.first
            : null;
    final categoryLabel = vendor.categoryIds.isNotEmpty
        ? _titleCase(vendor.categoryIds.first.replaceAll('_', ' '))
        : 'Production';
    final cityLabel = (vendor.locationId != null && vendor.locationId!.isNotEmpty)
        ? _titleCase(vendor.locationId!)
        : _selectedCity;
    final rateLabel = vendor.baseDayRatePaise != null
        ? 'From ₹${NumberFormat('#,##,###', 'en_IN').format(vendor.baseDayRatePaise! / 100)} / day'
        : 'Line-item quote';

    return InkWell(
      onTap: () => context.push('/vendors/${vendor.vendorId}'),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.glassBorder),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              height: 164,
              width: double.infinity,
              color: AppColors.surfaceLighter,
              child: image != null
                  ? Image.network(
                      image,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => const Center(
                        child: Icon(
                          Icons.speaker_group_outlined,
                          color: AppColors.textSecondary,
                          size: 28,
                        ),
                      ),
                    )
                  : const Center(
                      child: Icon(
                        Icons.speaker_group_outlined,
                        color: AppColors.textSecondary,
                        size: 28,
                      ),
                    ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          vendor.businessName,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (vendor.verified) ...[
                        const SizedBox(width: 8),
                        const Tooltip(
                          message: 'Verified Crew',
                          child: _VerifiedDot(),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '$categoryLabel · $cityLabel',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 12),
                  const Divider(height: 1, color: AppColors.glassBorder),
                  const SizedBox(height: 12),
                  Text(
                    rateLabel,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLoadingRow(bool isDesktop) {
    return Container(
      height: 180,
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: const Center(
        child: SizedBox(
          width: 22,
          height: 22,
          child: CircularProgressIndicator(
            strokeWidth: 2,
            color: AppColors.primary,
          ),
        ),
      ),
    );
  }

  Widget _buildEmptyCard(String message, IconData icon) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        children: [
          Icon(icon, size: 28, color: AppColors.textSecondary),
          const SizedBox(height: 10),
          Text(
            message,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }

  VenueModel _placeholderVenue() {
    return VenueModel(
      venueId: 'v-demo-palace',
      name: 'The Grand Imperial Hall',
      venueTypeId: 'convention',
      locationId: 'raipur',
      capacity: 650,
      priceFrom: 350000,
      priceTo: 500000,
      images: const [],
      status: 'active',
      verified: true,
      createdAt: Timestamp.now(),
    );
  }

  String _titleCase(String input) {
    return input
        .split(' ')
        .where((s) => s.isNotEmpty)
        .map((s) => '${s[0].toUpperCase()}${s.length > 1 ? s.substring(1) : ''}')
        .join(' ');
  }
}

class _BriefField extends StatelessWidget {
  final String label;
  final Widget child;

  const _BriefField({required this.label, required this.child});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          label,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 11.5,
            fontWeight: FontWeight.w500,
          ),
        ),
        const SizedBox(height: 4),
        child,
      ],
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  final String actionLabel;
  final VoidCallback onAction;

  const _SectionHeader({
    required this.title,
    required this.actionLabel,
    required this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          title,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 18,
            fontWeight: FontWeight.w600,
            letterSpacing: -0.2,
          ),
        ),
        InkWell(
          onTap: onAction,
          borderRadius: BorderRadius.circular(6),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  actionLabel,
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(width: 4),
                const Icon(
                  Icons.arrow_forward_rounded,
                  color: AppColors.textSecondary,
                  size: 14,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _VerifiedDot extends StatelessWidget {
  const _VerifiedDot();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 7,
      height: 7,
      decoration: const BoxDecoration(
        color: AppColors.success,
        shape: BoxShape.circle,
      ),
    );
  }
}
