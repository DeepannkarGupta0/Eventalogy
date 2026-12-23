import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/image_url.dart';
import '../../../../core/widgets/responsive_web_container.dart';
import '../../../../core/widgets/web_footer.dart';
import '../../../../core/widgets/web_nav_bar.dart';
import '../../../../models/vendor_model.dart';
import '../../../../services/auth_state_notifier.dart';
import '../../../../services/firestore/catalog_repository.dart';
import '../../../../services/public_catalog_service.dart';
import '../../shell/user_shell_screen.dart';

class VendorListingScreen extends StatefulWidget {
  final String? categoryId;
  const VendorListingScreen({super.key, this.categoryId});

  @override
  State<VendorListingScreen> createState() => _VendorListingScreenState();
}

class _VendorListingScreenState extends State<VendorListingScreen> {
  int _limit = 50;
  int _reloadToken = 0;

  String? get categoryId => widget.categoryId;

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;
    final hasShell = UserShellScreen.maybeOf(context) != null;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: isDesktop
          ? (hasShell ? null : const WebNavBar(currentIndex: 3))
          : AppBar(
              backgroundColor: AppColors.background,
              elevation: 0,
              title: const Text(
                'Vendors',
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
                      'Vendors',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: isDesktop ? 26 : 20,
                        fontWeight: FontWeight.w600,
                        letterSpacing: -0.4,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Production teams listed on Eventology for audio, lighting, staging, décor and hospitality.',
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
                child: authStateNotifier.isAuthenticated
                    ? (categoryId == null
                          ? _buildAllVendorsStream()
                          : _buildCategoryVendorsStream())
                    : _buildGuestVendors(),
              ),
            ),
            if (isDesktop) const WebFooter(),
          ],
        ),
      ),
    );
  }

  Widget _buildGuestVendors() {
    return FutureBuilder<PublicCatalogResult>(
      key: ValueKey('guest_${categoryId ?? 'all'}_$_reloadToken'),
      future: PublicCatalogService.fetchCatalog(
        tab: 'vendors',
        limit: 48,
        categoryId: categoryId,
        force: _reloadToken > 0,
      ),
      builder: (context, snapshot) {
        if (snapshot.hasError) {
          return _buildError();
        }
        if (!snapshot.hasData) {
          return const Padding(
            padding: EdgeInsets.all(60.0),
            child: Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            ),
          );
        }
        return _buildVendorResponsiveGrid(context, snapshot.data!.vendors);
      },
    );
  }

  Widget _buildAllVendorsStream() {
    return StreamBuilder<List<VendorModel>>(
      key: ValueKey('all_$_reloadToken'),
      stream: CatalogRepository.streamFeaturedVendors(limit: _limit),
      builder: (context, snapshot) => _buildStreamBody(snapshot),
    );
  }

  Widget _buildCategoryVendorsStream() {
    return StreamBuilder<List<VendorModel>>(
      key: ValueKey('cat_${categoryId}_$_reloadToken'),
      stream: CatalogRepository.streamVendorsByCategory(
        categoryId!,
        limit: _limit,
      ),
      builder: (context, snapshot) => _buildStreamBody(snapshot),
    );
  }

  Widget _buildStreamBody(AsyncSnapshot<List<VendorModel>> snapshot) {
    if (snapshot.hasError) {
      return _buildError();
    }
    if (snapshot.connectionState == ConnectionState.waiting &&
        !snapshot.hasData) {
      return const Padding(
        padding: EdgeInsets.all(60.0),
        child: Center(
          child: CircularProgressIndicator(color: AppColors.primary),
        ),
      );
    }
    return _buildVendorResponsiveGrid(context, snapshot.data ?? []);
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
            "Couldn't load vendors. Check your connection and try again.",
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

  Widget _buildVendorResponsiveGrid(
    BuildContext context,
    List<VendorModel> vendors,
  ) {
    if (vendors.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(60.0),
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.groups_outlined,
                size: 42,
                color: AppColors.textSecondary,
              ),
              SizedBox(height: 14),
              Text(
                'No vendors listed yet',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              SizedBox(height: 6),
              Text(
                'New vendors will appear here when they are added.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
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
            (constraints.maxWidth - spacing * (crossAxisCount - 1)) /
            crossAxisCount;
        return Column(
          children: [
            Wrap(
              spacing: spacing,
              runSpacing: spacing,
              children: vendors
                  .map(
                    (vendor) => SizedBox(
                      width: cardWidth,
                      child: _buildVendorCard(context, vendor),
                    ),
                  )
                  .toList(),
            ),
            if (authStateNotifier.isAuthenticated && vendors.length >= _limit)
              Padding(
                padding: const EdgeInsets.only(top: 28),
                child: OutlinedButton(
                  onPressed: () => setState(() => _limit += 50),
                  style: OutlinedButton.styleFrom(
                    side: const BorderSide(color: AppColors.glassBorder),
                    foregroundColor: AppColors.textPrimary,
                    minimumSize: const Size(0, 44),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 12,
                    ),
                  ),
                  child: Text('Load more (${vendors.length} shown)'),
                ),
              ),
          ],
        );
      },
    );
  }

  Widget _buildVendorCard(BuildContext context, VendorModel vendor) {
    final image =
        (vendor.portfolioImages != null && vendor.portfolioImages!.isNotEmpty)
        ? vendor.portfolioImages!.first
        : null;
    final categoryLabel = _formatCategory(vendor.categoryIds);
    final rateLabel = vendor.baseDayRatePaise != null
        ? 'From ₹${NumberFormat('#,##,###', 'en_IN').format(vendor.baseDayRatePaise! / 100)} / day'
        : 'Line-item quote';

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push('/vendors/${vendor.vendorId}'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 160,
              width: double.infinity,
              color: AppColors.surfaceLighter,
              child: image != null
                  ? Image.network(
                      appImageUrl(image),
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => const Center(
                        child: Icon(
                          Icons.speaker_group_outlined,
                          size: 30,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    )
                  : const Center(
                      child: Icon(
                        Icons.speaker_group_outlined,
                        size: 30,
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
                          vendor.businessName,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary,
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (vendor.verified) ...[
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
                    vendor.rating != null
                        ? '$categoryLabel · ${vendor.rating!.toStringAsFixed(1)} stars'
                        : categoryLabel,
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
                        'View profile',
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

  String _formatCategory(List<String> categoryIds) {
    if (categoryIds.isEmpty) return 'Production crew';
    final first = categoryIds.first
        .replaceFirst(RegExp(r'^cat_'), '')
        .replaceAll(RegExp(r'[_-]+'), ' ')
        .trim();
    final label = first.isEmpty
        ? 'Production crew'
        : first
              .split(' ')
              .where((part) => part.isNotEmpty)
              .map(
                (part) =>
                    '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
              )
              .join(' ');
    if (categoryIds.length > 1) {
      return '$label +${categoryIds.length - 1} more';
    }
    return label;
  }
}
