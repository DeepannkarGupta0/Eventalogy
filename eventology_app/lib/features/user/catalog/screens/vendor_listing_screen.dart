import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../services/firestore/catalog_repository.dart';
import '../../../../models/vendor_model.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/web_nav_bar.dart';
import '../../../../core/widgets/web_footer.dart';
import '../../../../core/widgets/responsive_web_container.dart';
import '../../shell/user_shell_screen.dart';

class VendorListingScreen extends StatefulWidget {
  final String? categoryId;
  const VendorListingScreen({super.key, this.categoryId});

  @override
  State<VendorListingScreen> createState() => _VendorListingScreenState();
}

class _VendorListingScreenState extends State<VendorListingScreen> {
  int _limit = 50;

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
                'Production Crews',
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
                      'Production Crews',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: isDesktop ? 26 : 20,
                        fontWeight: FontWeight.w600,
                        letterSpacing: -0.4,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Verified audio, rigging, lighting, staging, and hospitality contractors.',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13.5,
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
                child: categoryId == null
                    ? _buildAllVendorsStream()
                    : _buildCategoryVendorsStream(),
              ),
            ),

            if (isDesktop) const WebFooter(),
          ],
        ),
      ),
    );
  }

  Widget _buildAllVendorsStream() {
    return StreamBuilder<List<VendorModel>>(
      stream: CatalogRepository.streamFeaturedVendors(limit: _limit),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Padding(
            padding: EdgeInsets.all(60.0),
            child: Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            ),
          );
        }
        if (snapshot.hasError) {
          return Center(
            child: Text(
              "Couldn't load vendors. Check your connection and try again.",
              style: const TextStyle(color: AppColors.textSecondary),
            ),
          );
        }
        return _buildVendorResponsiveGrid(context, snapshot.data ?? []);
      },
    );
  }

  Widget _buildCategoryVendorsStream() {
    return StreamBuilder<List<VendorModel>>(
      stream: CatalogRepository.streamVendorsByCategory(
        categoryId!,
        limit: _limit,
      ),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Padding(
            padding: EdgeInsets.all(60.0),
            child: Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            ),
          );
        }
        if (snapshot.hasError) {
          return Center(
            child: Text(
              "Couldn't load vendors. Check your connection and try again.",
              style: const TextStyle(color: AppColors.textSecondary),
            ),
          );
        }
        return _buildVendorResponsiveGrid(context, snapshot.data ?? []);
      },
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
                'No production crews found',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              SizedBox(height: 6),
              Text(
                'Try exploring a different category or adjusting your filters.',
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

        return Column(
          children: [
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: crossAxisCount,
                crossAxisSpacing: 20,
                mainAxisSpacing: 20,
                mainAxisExtent: 298,
              ),
              itemCount: vendors.length,
              itemBuilder: (context, index) {
                return _buildVendorCard(context, vendors[index]);
              },
            ),
            if (vendors.length >= _limit)
              Padding(
                padding: const EdgeInsets.only(top: 28),
                child: OutlinedButton(
                  onPressed: () => setState(() => _limit += 50),
                  style: OutlinedButton.styleFrom(
                    side: const BorderSide(color: AppColors.glassBorder),
                    foregroundColor: AppColors.textPrimary,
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
    final categoryLabel = vendor.categoryIds.isNotEmpty
        ? vendor.categoryIds.first.replaceAll('_', ' ').toUpperCase()
        : 'PRODUCTION';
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
          children: [
            Container(
              height: 160,
              width: double.infinity,
              color: AppColors.surfaceLighter,
              child: image != null
                  ? Image.network(
                      image,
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
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                vendor.businessName,
                                style: const TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.textPrimary,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            if (vendor.verified) ...[
                              const SizedBox(width: 8),
                              Container(
                                width: 7,
                                height: 7,
                                decoration: const BoxDecoration(
                                  color: AppColors.success,
                                  shape: BoxShape.circle,
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          vendor.rating != null
                              ? '$categoryLabel · ★ ${vendor.rating!.toStringAsFixed(1)}'
                              : categoryLabel,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                    Column(
                      children: [
                        const Divider(color: AppColors.glassBorder, height: 1),
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              rateLabel,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                                color: AppColors.textPrimary,
                              ),
                            ),
                            const Text(
                              'Request Quote',
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
