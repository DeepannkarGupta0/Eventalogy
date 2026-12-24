import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/image_url.dart';
import '../../../../models/venue_model.dart';
import '../../../../services/auth_state_notifier.dart';
import '../../../../services/firestore/catalog_repository.dart';
import '../../../../services/plan_approval_api_service.dart';
import '../../../../services/analytics_service.dart';
import '../../../../services/public_catalog_service.dart';

class VenueDetailScreen extends StatefulWidget {
  final String venueId;
  const VenueDetailScreen({super.key, required this.venueId});

  @override
  State<VenueDetailScreen> createState() => _VenueDetailScreenState();
}

class _VenueDetailScreenState extends State<VenueDetailScreen> {
  late Future<_VenueDetailData?> _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  bool get _isGuest {
    try {
      return FirebaseAuth.instance.currentUser == null;
    } catch (_) {
      return true;
    }
  }

  Future<_VenueDetailData?> _load() async {
    if (_isGuest) {
      final listing = await PublicCatalogService.fetchListing(widget.venueId);
      final venue = listing?.type == 'venue' ? listing?.venue : null;
      if (venue == null) return null;
      return _VenueDetailData(
        venue: venue,
        locationLabel: venue.locationId.trim().isEmpty
            ? null
            : venue.locationId.trim(),
        typeLabel: venue.venueTypeId.trim().isEmpty
            ? null
            : venue.venueTypeId.trim(),
      );
    }

    final venue = await CatalogRepository.getVenue(widget.venueId);
    if (venue == null) return null;

    String? locationLabel;
    try {
      final location = await CatalogRepository.getLocation(venue.locationId);
      if (location != null) {
        final parts = [
          location.city,
          location.state,
        ].map((e) => e.trim()).where((e) => e.isNotEmpty).toSet().toList();
        if (parts.isNotEmpty) locationLabel = parts.join(', ');
      }
    } catch (_) {}

    String? typeLabel;
    try {
      final type = await CatalogRepository.getVenueType(venue.venueTypeId);
      final name = type?.name.trim() ?? '';
      if (name.isNotEmpty) typeLabel = name;
    } catch (_) {}

    return _VenueDetailData(
      venue: venue,
      locationLabel: locationLabel,
      typeLabel: typeLabel,
    );
  }

  void _retry() {
    setState(() => _future = _load());
  }

  Future<void> _addToShortlist(VenueModel venue, String? city) async {
    final user = authStateNotifier.user ?? FirebaseAuth.instance.currentUser;
    if (user == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Sign in to save this venue to your shortlist.'),
          backgroundColor: AppColors.surfaceHighlight,
          action: SnackBarAction(
            label: 'Sign in',
            textColor: AppColors.primary,
            onPressed: () => context.push('/login'),
          ),
        ),
      );
      return;
    }
    try {
      await PlanApprovalApiService().addToShortlist(
        type: 'venue',
        itemId: venue.venueId,
        name: venue.name,
        city: city ?? '',
      );
      AnalyticsService.instance.track('shortlist_added',
          page: '/venues/${venue.venueId}',
          properties: {'type': 'venue', 'itemId': venue.venueId});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${venue.name} added to your shortlist.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    }
  }

  void _addToPlan(VenueModel venue, String? city) {
    context.push(
      '/ai-chat',
      extra: {
        'autoOpenChat': true,
        'initialMessage':
            'I want to plan an event at ${venue.name}${city != null && city.isNotEmpty ? ' in $city' : ''}.',
        'initialRequirements': {
          if (city != null && city.isNotEmpty) 'location': city,
          'preferredVenueId': venue.venueId,
          'preferredVenueName': venue.name,
        },
      },
    );
  }

  String _formatRupees(num amount) =>
      '₹${NumberFormat('#,##,###', 'en_IN').format(amount.round())}';

  String _priceLabel(VenueModel venue) {
    final from = venue.priceFrom;
    final to = venue.priceTo;
    if (from != null && to != null && to > from) {
      return '${_formatRupees(from)} – ${_formatRupees(to)}';
    }
    if (from != null) return 'From ${_formatRupees(from)}';
    if (to != null) return 'Up to ${_formatRupees(to)}';
    return 'Price on request';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        scrolledUnderElevation: 0,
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
              context.go('/venues');
            }
          },
        ),
        title: const Text(
          'Venue details',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.glassBorder),
        ),
      ),
      body: FutureBuilder<_VenueDetailData?>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            );
          }
          if (snapshot.hasError) {
            return _buildStateMessage(
              icon: Icons.cloud_off_rounded,
              title: "Couldn't load this venue",
              body: 'Check your connection and try again.',
              actionLabel: 'Try again',
              onAction: _retry,
            );
          }
          final data = snapshot.data;
          if (data == null) {
            return _buildStateMessage(
              icon: Icons.search_off_rounded,
              title: 'Venue not found',
              body: 'This venue may have been removed or is not available right now.',
              actionLabel: 'Browse venues',
              onAction: () => context.go('/venues'),
            );
          }
          return _buildContent(data);
        },
      ),
    );
  }

  Widget _buildStateMessage({
    required IconData icon,
    required String title,
    required String body,
    required String actionLabel,
    required VoidCallback onAction,
  }) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 22),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 34, color: AppColors.textSecondary),
                const SizedBox(height: 12),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  body,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13.5,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 18),
                OutlinedButton(
                  onPressed: onAction,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.textPrimary,
                    side: const BorderSide(color: AppColors.glassBorder),
                    minimumSize: const Size(0, 44),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: Text(actionLabel),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildContent(_VenueDetailData data) {
    final venue = data.venue;
    final isDesktop = MediaQuery.of(context).size.width >= 960;
    final heroImage = venue.images.isNotEmpty ? venue.images.first : null;
    final metaParts = <String>[
      if (data.typeLabel != null) data.typeLabel!,
      if (data.locationLabel != null) data.locationLabel!,
    ];

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(0, 0, 0, isDesktop ? 40 : 96),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: const BorderRadius.vertical(
                  bottom: Radius.circular(20),
                ),
                child: AspectRatio(
                  aspectRatio: isDesktop ? 16 / 7 : 16 / 10,
                  child: heroImage != null
                      ? Image.network(
                          appImageUrl(heroImage),
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => _imageFallback(),
                        )
                      : _imageFallback(),
                ),
              ),
              Padding(
                padding: EdgeInsets.fromLTRB(
                  isDesktop ? 28 : 18,
                  isDesktop ? 26 : 20,
                  isDesktop ? 28 : 18,
                  0,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        _statusPill(
                          venue.verified ? 'Verified venue' : 'Listed venue',
                          venue.verified
                              ? AppColors.success
                              : AppColors.textSecondary,
                          venue.verified
                              ? Icons.verified_outlined
                              : Icons.storefront_outlined,
                        ),
                        if (metaParts.isNotEmpty)
                          Text(
                            metaParts.join(' · '),
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 13,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      venue.name,
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: isDesktop ? 32 : 25,
                        fontWeight: FontWeight.w700,
                        letterSpacing: -0.5,
                        height: 1.2,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      venue.description?.trim().isNotEmpty == true
                          ? venue.description!.trim()
                          : 'The venue has not added a description yet. Send an enquiry to ask about the space and availability.',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 14,
                        height: 1.55,
                      ),
                    ),
                    const SizedBox(height: 20),
                    Wrap(
                      spacing: 12,
                      runSpacing: 12,
                      children: [
                        _factTile(
                          Icons.groups_outlined,
                          'Capacity',
                          venue.capacity > 0
                              ? '${NumberFormat('#,##,###', 'en_IN').format(venue.capacity)} guests'
                              : 'Shared on enquiry',
                        ),
                        _factTile(
                          Icons.payments_outlined,
                          'Indicative pricing',
                          _priceLabel(venue),
                        ),
                        if (data.locationLabel != null)
                          _factTile(
                            Icons.location_on_outlined,
                            'Location',
                            data.locationLabel!,
                          ),
                      ],
                    ),
                    const SizedBox(height: 26),
                    const Text(
                      'Amenities & highlights',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 10),
                    if (venue.amenities.isEmpty)
                      const Text(
                        'The venue has not listed specific amenities yet. Ask about what is included when you enquire.',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 13.5,
                          height: 1.45,
                        ),
                      )
                    else
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: venue.amenities
                            .map(
                              (amenity) => Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 9,
                                ),
                                decoration: BoxDecoration(
                                  color: AppColors.surface,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(
                                    color: AppColors.glassBorder,
                                  ),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(
                                      Icons.check_rounded,
                                      size: 14,
                                      color: AppColors.primary,
                                    ),
                                    const SizedBox(width: 6),
                                    Flexible(
                                      child: Text(
                                        amenity,
                                        style: const TextStyle(
                                          color: AppColors.textPrimary,
                                          fontSize: 13,
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            )
                            .toList(),
                      ),
                    if (venue.images.length > 1) ...[
                      const SizedBox(height: 28),
                      const Text(
                        'Photos',
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 10),
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: venue.images.length,
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              mainAxisSpacing: 10,
                              crossAxisSpacing: 10,
                              childAspectRatio: 1.4,
                            ),
                        itemBuilder: (context, index) => ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Image.network(
                            appImageUrl(venue.images[index]),
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) =>
                                Container(color: AppColors.surfaceLighter),
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 24),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: const Text(
                        'Pricing, availability, taxes and cancellation terms are confirmed by the venue in a written quote before you book.',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 13,
                          height: 1.45,
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        key: const Key('venue_add_to_plan_btn'),
                        onPressed: () =>
                            _addToPlan(venue, data.locationLabel?.split(',').first.trim()),
                        icon: const Icon(
                          Icons.auto_awesome_rounded,
                          size: 18,
                        ),
                        label: const Text(
                          'Add to plan',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.black,
                          elevation: 0,
                          minimumSize: const Size(0, 48),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 14,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        key: const Key('venue_add_to_shortlist_btn'),
                        onPressed: () =>
                            _addToShortlist(venue, data.locationLabel?.split(',').first.trim()),
                        icon: const Icon(
                          Icons.bookmark_add_outlined,
                          size: 18,
                        ),
                        label: const Text(
                          'Add to shortlist',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppColors.textPrimary,
                          side: const BorderSide(color: AppColors.glassBorder),
                          minimumSize: const Size(0, 48),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Enquiries are sent only after you review an AI plan and an admin approves it.',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                        height: 1.4,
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
  }

  Widget _imageFallback() {
    return Container(
      color: AppColors.surfaceLighter,
      alignment: Alignment.center,
      child: const Icon(
        Icons.apartment_outlined,
        size: 44,
        color: AppColors.textSecondary,
      ),
    );
  }

  Widget _statusPill(String label, Color color, IconData icon) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: color),
          const SizedBox(width: 5),
          Text(
            label,
            style: TextStyle(
              color: color,
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _factTile(IconData icon, String label, String value) {
    return Container(
      constraints: const BoxConstraints(minWidth: 150, maxWidth: 260),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 17, color: AppColors.textSecondary),
          const SizedBox(width: 9),
          Flexible(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    height: 1.3,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _VenueDetailData {
  final VenueModel venue;
  final String? locationLabel;
  final String? typeLabel;

  const _VenueDetailData({
    required this.venue,
    this.locationLabel,
    this.typeLabel,
  });
}
