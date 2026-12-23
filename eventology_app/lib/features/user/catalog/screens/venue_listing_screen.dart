import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/responsive_web_container.dart';
import '../../../../core/widgets/web_footer.dart';
import '../../../../core/widgets/web_nav_bar.dart';
import '../../../../models/venue_model.dart';
import '../../../../services/firestore/catalog_repository.dart';

class VenueListingScreen extends StatefulWidget {
  const VenueListingScreen({super.key});

  @override
  State<VenueListingScreen> createState() => _VenueListingScreenState();
}

class _VenueListingScreenState extends State<VenueListingScreen> {
  int _limit = 50;
  int _reloadToken = 0;

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: isDesktop
          ? const WebNavBar(currentIndex: 2)
          : AppBar(
              backgroundColor: AppColors.background,
              elevation: 0,
              title: const Text(
                'Venues',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary,
                ),
              ),
              centerTitle: true,
              bottom: const PreferredSize(
                preferredSize: Size.fromHeight(1),
                child: Divider(height: 1, color: AppColors.glassBorder),
              ),
            ),
      body: SingleChildScrollView(
        child: Column(
          children: [
            Container(
              width: double.infinity,
              padding: EdgeInsets.symmetric(vertical: isDesktop ? 36 : 20),
              decoration: const BoxDecoration(
                color: AppColors.background,
                border: Border(
                  bottom: BorderSide(color: AppColors.glassBorder),
                ),
              ),
              child: ResponsiveWebContainer(
                maxWidth: 1240,
                padding: EdgeInsets.symmetric(horizontal: isDesktop ? 32 : 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Venues',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: isDesktop ? 26 : 20,
                        fontWeight: FontWeight.w600,
                        letterSpacing: -0.4,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Event spaces listed on Eventology, with capacity and pricing as provided by each venue.',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13.5,
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.symmetric(vertical: isDesktop ? 32 : 20),
              child: ResponsiveWebContainer(
                maxWidth: 1240,
                padding: EdgeInsets.symmetric(horizontal: isDesktop ? 32 : 20),
                child: StreamBuilder<List<VenueModel>>(
                  key: ValueKey(_reloadToken),
                  stream: CatalogRepository.streamActiveVenues(limit: _limit),
                  builder: (context, snapshot) {
                    if (snapshot.hasError) {
                      return _buildError();
                    }
                    if (snapshot.connectionState == ConnectionState.waiting &&
                        !snapshot.hasData) {
                      return const Padding(
                        padding: EdgeInsets.all(60.0),
                        child: Center(
                          child: CircularProgressIndicator(
                            color: AppColors.primary,
                          ),
                        ),
                      );
                    }
                    final venues = snapshot.data ?? [];
                    if (venues.isEmpty) {
                      return const Padding(
                        padding: EdgeInsets.all(60.0),
                        child: Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.apartment_outlined,
                                size: 42,
                                color: AppColors.textSecondary,
                              ),
                              SizedBox(height: 14),
                              Text(
                                'No venues listed yet',
                                style: TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 16,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              SizedBox(height: 6),
                              Text(
                                'New venues will appear here when they are added.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }

                    return LayoutBuilder(
                      builder: (context, constraints) {
                        final crossAxisCount = constraints.maxWidth >= 1020
                            ? 3
                            : (constraints.maxWidth >= 640 ? 2 : 1);
                        const spacing = 20.0;
                        final cardWidth =
                            (constraints.maxWidth -
                                spacing * (crossAxisCount - 1)) /
                            crossAxisCount;
                        return Column(
                          children: [
                            Wrap(
                              spacing: spacing,
                              runSpacing: spacing,
                              children: venues
                                  .map(
                                    (venue) => SizedBox(
                                      width: cardWidth,
                                      child: _buildVenueCard(context, venue),
                                    ),
                                  )
                                  .toList(),
                            ),
                            if (venues.length >= _limit)
                              Padding(
                                padding: const EdgeInsets.only(top: 28),
                                child: OutlinedButton(
                                  onPressed: () => setState(() => _limit += 50),
                                  style: OutlinedButton.styleFrom(
                                    side: const BorderSide(
                                      color: AppColors.glassBorder,
                                    ),
                                    foregroundColor: AppColors.textPrimary,
                                    minimumSize: const Size(0, 44),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 20,
                                      vertical: 12,
                                    ),
                                  ),
                                  child: Text(
                                    'Load more (${venues.length} shown)',
                                  ),
                                ),
                              ),
                          ],
                        );
                      },
                    );
                  },
                ),
              ),
            ),
            if (isDesktop) const WebFooter(),
          ],
        ),
      ),
    );
  }

  Widget _buildError() {
    return Padding(
      padding: const EdgeInsets.all(40),
      child: Column(
        children: [
          const Icon(
            Icons.cloud_off_rounded,
            color: AppColors.textSecondary,
            size: 36,
          ),
          const SizedBox(height: 12),
          const Text(
            "Couldn't load venues. Check your connection and try again.",
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.textSecondary, fontSize: 13.5),
          ),
          const SizedBox(height: 14),
          OutlinedButton(
            onPressed: () => setState(() => _reloadToken++),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.textPrimary,
              side: const BorderSide(color: AppColors.glassBorder),
              minimumSize: const Size(0, 44),
            ),
            child: const Text('Try again'),
          ),
        ],
      ),
    );
  }

  Widget _buildVenueCard(BuildContext context, VenueModel venue) {
    final rateLabel = venue.priceFrom != null
        ? 'From ₹${NumberFormat('#,##,###', 'en_IN').format(venue.priceFrom)} / day'
        : 'Price on request';
    final location = _formatPlace(venue.locationId);

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push('/venues/${venue.venueId}'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 160,
              width: double.infinity,
              color: AppColors.surfaceLighter,
              child: venue.images.isNotEmpty
                  ? Image.network(
                      venue.images.first,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => const Center(
                        child: Icon(
                          Icons.apartment_outlined,
                          size: 32,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    )
                  : const Center(
                      child: Icon(
                        Icons.apartment_outlined,
                        size: 32,
                        color: AppColors.textSecondary,
                      ),
                    ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(
                          venue.name,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary,
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (venue.verified) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.success.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(
                              color: AppColors.success.withValues(alpha: 0.35),
                            ),
                          ),
                          child: const Text(
                            'Verified',
                            style: TextStyle(
                              color: AppColors.success,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '$location · ${venue.capacity} guests',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 12),
                  const Divider(color: AppColors.glassBorder, height: 1),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          rateLabel,
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                            color: AppColors.textPrimary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Text(
                        'View venue',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w500,
                        ),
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

  String _formatPlace(String? raw) {
    var value = (raw ?? '').trim();
    if (value.isEmpty) return 'Location not set';
    final lower = value.toLowerCase();
    for (final prefix in ['loc_', 'location_']) {
      if (lower.startsWith(prefix)) {
        value = value.substring(prefix.length);
        break;
      }
    }
    value = value.replaceAll(RegExp(r'[_-]+'), ' ').trim();
    if (value.isEmpty || value.length > 32) return 'Location not set';
    return value
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }
}
