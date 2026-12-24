import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/utils/image_url.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../core/widgets/web_footer.dart';
import '../../../core/widgets/web_nav_bar.dart';
import '../../../models/events_model.dart';
import '../../../models/vendor_model.dart';
import '../../../models/venue_model.dart';
import '../../../services/auth_state_notifier.dart';
import '../../../services/firestore/catalog_repository.dart';
import '../../../services/firestore/events_repository.dart';
import '../../../services/public_catalog_service.dart';
import '../ai/widgets/floating_ai_concierge.dart';
import '../events/widgets/create_event_sheet.dart';
import '../shell/user_shell_screen.dart';

class UserHomeView extends StatefulWidget {
  final bool showFloatingChat;

  const UserHomeView({super.key, this.showFloatingChat = false});

  @override
  State<UserHomeView> createState() => _UserHomeViewState();
}

class _UserHomeViewState extends State<UserHomeView> {
  void _openPlanner() => context.go('/planner');

  void _openCreateEvent() => CreateEventSheet.show(context);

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
              padding: EdgeInsets.fromLTRB(
                isDesktop ? 32 : 20,
                isDesktop ? 36 : 20,
                isDesktop ? 32 : 20,
                isDesktop ? 48 : 32,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildHero(isDesktop),
                  _buildActiveEventsSection(isDesktop),
                  const SizedBox(height: 44),
                  _buildVenuesSection(isDesktop),
                  const SizedBox(height: 40),
                  _buildCrewsSection(isDesktop),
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

    return Stack(children: [scaffold, const FloatingAiConcierge()]);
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
            'EVENTALOGY',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 14,
              fontWeight: FontWeight.w700,
              letterSpacing: 2.0,
            ),
          ),
        ],
      ),
      actions: [
        IconButton(
          tooltip: 'Browse venues',
          icon: const Icon(
            Icons.search_rounded,
            color: AppColors.textPrimary,
            size: 22,
          ),
          onPressed: () => context.push('/venues'),
        ),
        const SizedBox(width: 6),
      ],
      bottom: const PreferredSize(
        preferredSize: Size.fromHeight(1),
        child: Divider(height: 1, color: AppColors.glassBorder),
      ),
    );
  }

  // ─── Hero ──────────────────────────────────────────────────────────────────

  Widget _buildHero(bool isDesktop) {
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(isDesktop ? 24 : 20),
        border: Border.all(color: AppColors.glassBorder),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF1C1810), AppColors.surface, AppColors.background],
          stops: [0.0, 0.55, 1.0],
        ),
      ),
      child: Stack(
        children: [
          Positioned(
            top: -130,
            right: -90,
            child: IgnorePointer(
              child: Container(
                width: 340,
                height: 340,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      AppColors.primary.withValues(alpha: 0.18),
                      AppColors.primary.withValues(alpha: 0.0),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.all(isDesktop ? 44 : 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(width: 22, height: 1.5, color: AppColors.primary),
                    const SizedBox(width: 10),
                    const Text(
                      'Event planning workspace',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
                SizedBox(height: isDesktop ? 22 : 16),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 640),
                  child: Text(
                    'From first brief to show day.',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: isDesktop ? 46 : 31,
                      height: 1.08,
                      fontWeight: FontWeight.w700,
                      letterSpacing: isDesktop ? -1.4 : -0.8,
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 560),
                  child: Text(
                    'Tell us the city, date and guest count. We bring venues, production crews, budgets and safety checks into one clear plan.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: isDesktop ? 15.5 : 14,
                      height: 1.55,
                    ),
                  ),
                ),
                SizedBox(height: isDesktop ? 28 : 22),
                Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    ElevatedButton.icon(
                      onPressed: _openPlanner,
                      icon: const Icon(Icons.arrow_forward_rounded, size: 17),
                      label: const Text('Plan a new event'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.black,
                        elevation: 0,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 20,
                          vertical: 15,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                        textStyle: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    OutlinedButton.icon(
                      onPressed: _openCreateEvent,
                      icon: const Icon(Icons.add_rounded, size: 18),
                      label: const Text('Create event manually'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.textPrimary,
                        side: const BorderSide(color: AppColors.glassBorder),
                        backgroundColor: AppColors.glassBackground,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 15,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                        textStyle: const TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                SizedBox(height: isDesktop ? 28 : 22),
                const Wrap(
                  spacing: 18,
                  runSpacing: 8,
                  children: [
                    _HeroPoint(text: 'Budget estimate'),
                    _HeroPoint(text: 'Verified venues & crews'),
                    _HeroPoint(text: 'Safety & layout check'),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ─── Active events ─────────────────────────────────────────────────────────

  Widget _buildActiveEventsSection(bool isDesktop) {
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
            final events = snapshot.data ?? const <EventModel>[];
            if (events.isEmpty) {
              return const SizedBox.shrink();
            }
            final visible = events.take(3).toList();

            return Padding(
              padding: const EdgeInsets.only(top: 40),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _SectionHeader(
                    title: 'Your events',
                    actionLabel: 'All events',
                    onAction: () => context.push('/my-events'),
                  ),
                  const SizedBox(height: 16),
                  if (isDesktop)
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (int i = 0; i < 3; i++) ...[
                          Expanded(
                            child: i < visible.length
                                ? _buildEventCard(visible[i])
                                : const SizedBox.shrink(),
                          ),
                          if (i < 2) const SizedBox(width: 16),
                        ],
                      ],
                    )
                  else
                    Column(
                      children: [
                        for (final event in visible)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: _buildEventCard(event),
                          ),
                      ],
                    ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildEventCard(EventModel event) {
    final metaParts = <String>[
      DateFormat('dd MMM yyyy').format(event.eventDate.toDate()),
    ];
    final location = _humanizeId(event.locationId ?? '');
    if (location.isNotEmpty) metaParts.add(location);
    if (event.guestCount != null) metaParts.add('${event.guestCount} guests');
    final statusLabel = _titleCase(event.status.replaceAll('_', ' '));

    return InkWell(
      onTap: () => context.push('/my-events/${event.eventId}'),
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(14),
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
                              : 'Untitled event',
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 15,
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
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.surfaceLighter,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          statusLabel,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    metaParts.join('  ·  '),
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                      height: 1.3,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            const Icon(
              Icons.arrow_outward_rounded,
              color: AppColors.textSecondary,
              size: 18,
            ),
          ],
        ),
      ),
    );
  }

  // ─── Venues ────────────────────────────────────────────────────────────────

  Widget _buildVenuesSection(bool isDesktop) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _SectionHeader(
          title: 'Featured venues',
          actionLabel: 'View all',
          onAction: () => context.push('/venues'),
        ),
        const SizedBox(height: 16),
        if (!authStateNotifier.isAuthenticated)
          FutureBuilder<PublicCatalogResult>(
            future: PublicCatalogService.fetchCatalog(tab: 'venues', limit: 3),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return _buildLoadingCards(isDesktop);
              }
              if (snapshot.hasError) {
                return _buildStateCard(
                  icon: Icons.cloud_off_rounded,
                  title: "Couldn't load venues",
                  body: 'Check your connection and try again.',
                  actionLabel: 'Open venue catalog',
                  onAction: () => context.push('/venues'),
                );
              }
              final venues = snapshot.data?.venues ?? const <VenueModel>[];
              if (venues.isEmpty) {
                return _buildStateCard(
                  icon: Icons.apartment_outlined,
                  title: 'No venues listed yet',
                  body: 'Verified venues will appear here as they join Eventalogy.',
                  actionLabel: 'Open venue catalog',
                  onAction: () => context.push('/venues'),
                );
              }
              return _buildCardGrid(
                isDesktop: isDesktop,
                children: venues.take(3).map(_buildVenueCard).toList(),
              );
            },
          )
        else
          StreamBuilder<List<VenueModel>>(
            stream: CatalogRepository.streamFeaturedVenues(limit: 3),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return _buildLoadingCards(isDesktop);
              }
              if (snapshot.hasError) {
                return _buildStateCard(
                  icon: Icons.cloud_off_rounded,
                  title: "Couldn't load venues",
                  body: 'Check your connection and try again.',
                  actionLabel: 'Open venue catalog',
                  onAction: () => context.push('/venues'),
                );
              }
              final venues = snapshot.data ?? const <VenueModel>[];
              if (venues.isEmpty) {
                return _buildStateCard(
                  icon: Icons.apartment_outlined,
                  title: 'No venues listed yet',
                  body: 'Verified venues will appear here as they join Eventalogy.',
                  actionLabel: 'Open venue catalog',
                  onAction: () => context.push('/venues'),
                );
              }
              return _buildCardGrid(
                isDesktop: isDesktop,
                children: venues.take(3).map(_buildVenueCard).toList(),
              );
            },
          ),
      ],
    );
  }

  Widget _buildVenueCard(VenueModel venue) {
    final image = venue.images.isNotEmpty ? venue.images.first : null;
    final city = _humanizeId(venue.locationId);
    final typeLabel = _humanizeId(venue.venueTypeId);
    final meta = <String>[
      if (typeLabel.isNotEmpty) typeLabel,
      if (city.isNotEmpty) city,
      if (venue.capacity > 0) '${venue.capacity} guests',
    ];
    final rateLabel = venue.priceFrom != null
        ? 'From ${_formatInr(venue.priceFrom!)} / day'
        : 'Request a quote';

    return _buildListingCard(
      onTap: () => context.push('/venues/${venue.venueId}'),
      image: image,
      fallbackIcon: Icons.apartment_outlined,
      title: venue.name.isNotEmpty ? venue.name : 'Event venue',
      verified: venue.verified,
      verifiedLabel: 'Verified venue',
      subtitle: meta.join('  ·  '),
      price: rateLabel,
    );
  }

  // ─── Crews ─────────────────────────────────────────────────────────────────

  Widget _buildCrewsSection(bool isDesktop) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _SectionHeader(
          title: 'Featured crews',
          actionLabel: 'View all',
          onAction: () => context.push('/vendors'),
        ),
        const SizedBox(height: 16),
        if (!authStateNotifier.isAuthenticated)
          FutureBuilder<PublicCatalogResult>(
            future: PublicCatalogService.fetchCatalog(tab: 'vendors', limit: 3),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return _buildLoadingCards(isDesktop);
              }
              if (snapshot.hasError) {
                return _buildStateCard(
                  icon: Icons.cloud_off_rounded,
                  title: "Couldn't load crews",
                  body: 'Check your connection and try again.',
                  actionLabel: 'Open crew directory',
                  onAction: () => context.push('/vendors'),
                );
              }
              final vendors = snapshot.data?.vendors ?? const <VendorModel>[];
              if (vendors.isEmpty) {
                return _buildStateCard(
                  icon: Icons.groups_outlined,
                  title: 'No crews listed yet',
                  body: 'Verified production crews will appear here as they join Eventalogy.',
                  actionLabel: 'Open crew directory',
                  onAction: () => context.push('/vendors'),
                );
              }
              return _buildCardGrid(
                isDesktop: isDesktop,
                children: vendors.take(3).map(_buildVendorCard).toList(),
              );
            },
          )
        else
          StreamBuilder<List<VendorModel>>(
            stream: CatalogRepository.streamFeaturedVendors(limit: 3),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return _buildLoadingCards(isDesktop);
              }
              if (snapshot.hasError) {
                return _buildStateCard(
                  icon: Icons.cloud_off_rounded,
                  title: "Couldn't load crews",
                  body: 'Check your connection and try again.',
                  actionLabel: 'Open crew directory',
                  onAction: () => context.push('/vendors'),
                );
              }
              final vendors = snapshot.data ?? const <VendorModel>[];
              if (vendors.isEmpty) {
                return _buildStateCard(
                  icon: Icons.groups_outlined,
                  title: 'No crews listed yet',
                  body: 'Verified production crews will appear here as they join Eventalogy.',
                  actionLabel: 'Open crew directory',
                  onAction: () => context.push('/vendors'),
                );
              }
              return _buildCardGrid(
                isDesktop: isDesktop,
                children: vendors.take(3).map(_buildVendorCard).toList(),
              );
            },
          ),
      ],
    );
  }

  Widget _buildVendorCard(VendorModel vendor) {
    final image =
        (vendor.portfolioImages != null && vendor.portfolioImages!.isNotEmpty)
        ? vendor.portfolioImages!.first
        : null;
    final category = vendor.categoryIds.isNotEmpty
        ? _humanizeId(vendor.categoryIds.first)
        : '';
    final city = _humanizeId(vendor.locationId ?? '');
    final rating = vendor.rating != null && vendor.rating! > 0
        ? '★ ${vendor.rating!.toStringAsFixed(1)}'
        : null;
    final meta = <String>[
      if (category.isNotEmpty) category,
      if (city.isNotEmpty) city,
      if (rating != null) rating,
    ];
    final rateLabel = vendor.baseDayRatePaise != null
        ? 'From ${_formatInr(vendor.baseDayRatePaise! / 100)} / day'
        : 'Custom quote';

    return _buildListingCard(
      onTap: () => context.push('/vendors/${vendor.vendorId}'),
      image: image,
      fallbackIcon: Icons.speaker_group_outlined,
      title: vendor.businessName.isNotEmpty
          ? vendor.businessName
          : 'Production crew',
      verified: vendor.verified,
      verifiedLabel: 'Verified crew',
      subtitle: meta.join('  ·  '),
      price: rateLabel,
    );
  }

  // ─── Shared cards & states ─────────────────────────────────────────────────

  Widget _buildListingCard({
    required VoidCallback onTap,
    required String? image,
    required IconData fallbackIcon,
    required String title,
    required bool verified,
    required String verifiedLabel,
    required String subtitle,
    required String price,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.glassBorder),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              height: 166,
              width: double.infinity,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Container(
                    color: AppColors.surfaceLighter,
                    child: image != null
                        ? Image.network(
                            appImageUrl(image),
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => Center(
                              child: Icon(
                                fallbackIcon,
                                color: AppColors.textSecondary.withValues(
                                  alpha: 0.7,
                                ),
                                size: 30,
                              ),
                            ),
                          )
                        : Center(
                            child: Icon(
                              fallbackIcon,
                              color: AppColors.textSecondary.withValues(
                                alpha: 0.7,
                              ),
                              size: 30,
                            ),
                          ),
                  ),
                  if (verified)
                    Positioned(
                      top: 12,
                      left: 12,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xCC0B0B0D),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: Colors.white12),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.verified_rounded,
                              size: 13,
                              color: AppColors.primary,
                            ),
                            const SizedBox(width: 5),
                            Text(
                              verifiedLabel,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 15.5,
                      fontWeight: FontWeight.w600,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                      height: 1.3,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          price,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Icon(
                        Icons.arrow_outward_rounded,
                        color: AppColors.textSecondary,
                        size: 17,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCardGrid({
    required bool isDesktop,
    required List<Widget> children,
  }) {
    if (!isDesktop) {
      return Column(
        children: [
          for (final child in children)
            Padding(padding: const EdgeInsets.only(bottom: 14), child: child),
        ],
      );
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (int i = 0; i < 3; i++) ...[
          Expanded(
            child: i < children.length ? children[i] : const SizedBox.shrink(),
          ),
          if (i < 2) const SizedBox(width: 16),
        ],
      ],
    );
  }

  Widget _buildLoadingCards(bool isDesktop) {
    return _buildCardGrid(
      isDesktop: isDesktop,
      children: List.generate(3, (_) => _buildSkeletonCard()),
    );
  }

  Widget _buildSkeletonCard() {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(height: 166, color: AppColors.surfaceLighter),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _skeletonBar(150, 12),
                const SizedBox(height: 10),
                _skeletonBar(100, 10),
                const SizedBox(height: 18),
                _skeletonBar(120, 12),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _skeletonBar(double width, double height) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(4),
      ),
    );
  }

  Widget _buildStateCard({
    required IconData icon,
    required String title,
    required String body,
    required String actionLabel,
    required VoidCallback onAction,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        children: [
          Icon(icon, size: 28, color: AppColors.textSecondary),
          const SizedBox(height: 12),
          Text(
            title,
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
              height: 1.4,
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: onAction,
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.textPrimary,
              side: const BorderSide(color: AppColors.glassBorder),
              minimumSize: const Size(0, 44),
            ),
            child: Text(actionLabel),
          ),
        ],
      ),
    );
  }

  String _formatInr(num amount) {
    return '₹${NumberFormat('#,##,###', 'en_IN').format(amount.round())}';
  }

  String _humanizeId(String raw) {
    var value = raw.trim();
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
}

class _HeroPoint extends StatelessWidget {
  final String text;

  const _HeroPoint({required this.text});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          Icons.check_circle_rounded,
          size: 15,
          color: AppColors.primary.withValues(alpha: 0.9),
        ),
        const SizedBox(width: 6),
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
        Expanded(
          child: Text(
            title,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 19,
              fontWeight: FontWeight.w600,
              letterSpacing: -0.3,
            ),
          ),
        ),
        TextButton(
          onPressed: onAction,
          style: TextButton.styleFrom(
            foregroundColor: AppColors.textSecondary,
            minimumSize: const Size(0, 44),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                actionLabel,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(width: 3),
              const Icon(Icons.arrow_forward_rounded, size: 15),
            ],
          ),
        ),
      ],
    );
  }
}
