import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/image_url.dart';
import '../../../../models/vendor_model.dart';
import '../../../../services/auth_state_notifier.dart';
import '../../../../services/firestore/catalog_repository.dart';
import '../../../../services/plan_approval_api_service.dart';
import '../../../../services/analytics_service.dart';
import '../../../../services/public_catalog_service.dart';

class VendorDetailScreen extends StatefulWidget {
  final String vendorId;
  const VendorDetailScreen({super.key, required this.vendorId});

  @override
  State<VendorDetailScreen> createState() => _VendorDetailScreenState();
}

class _VendorDetailScreenState extends State<VendorDetailScreen> {
  late Future<_VendorDetailData?> _future;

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

  Future<_VendorDetailData?> _load() async {
    if (_isGuest) {
      final listing = await PublicCatalogService.fetchListing(widget.vendorId);
      final vendor = listing?.type == 'vendor' ? listing?.vendor : null;
      if (vendor == null) return null;
      return _VendorDetailData(
        vendor: vendor,
        categoryNames: vendor.categoryIds,
      );
    }

    final vendor = await CatalogRepository.getVendor(widget.vendorId);
    if (vendor == null) return null;

    final categoryNames = <String>[];
    for (final categoryId in vendor.categoryIds.take(6)) {
      try {
        final category = await CatalogRepository.getCategory(categoryId);
        final name = category?.name.trim() ?? '';
        if (name.isNotEmpty && !categoryNames.contains(name)) {
          categoryNames.add(name);
        }
      } catch (_) {}
    }

    return _VendorDetailData(vendor: vendor, categoryNames: categoryNames);
  }

  void _retry() {
    setState(() => _future = _load());
  }

  Future<void> _addToShortlist(VendorModel vendor) async {
    final user = authStateNotifier.user ?? FirebaseAuth.instance.currentUser;
    if (user == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Sign in to save this vendor to your shortlist.'),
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
        type: 'vendor',
        itemId: vendor.vendorId,
        name: vendor.businessName,
      );
      AnalyticsService.instance.track('shortlist_added',
          page: '/vendors/${vendor.vendorId}',
          properties: {'type': 'vendor', 'itemId': vendor.vendorId});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('${vendor.businessName} added to your shortlist.'),
          ),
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

  void _addToPlan(VendorModel vendor) {
    context.push(
      '/ai-chat',
      extra: {
        'autoOpenChat': true,
        'initialMessage': 'I want to include ${vendor.businessName} in my event plan.',
        'initialRequirements': {
          'preferredVendorId': vendor.vendorId,
          'preferredVendorName': vendor.businessName,
        },
      },
    );
  }

  String _dayRateLabel(int? paise) {
    if (paise == null || paise <= 0) return 'Price on request';
    final rupees = paise / 100;
    return 'From ₹${NumberFormat('#,##,###', 'en_IN').format(rupees.round())} / day';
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
              context.go('/vendors');
            }
          },
        ),
        title: const Text(
          'Vendor details',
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
      body: FutureBuilder<_VendorDetailData?>(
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
              title: "Couldn't load this vendor",
              body: 'Check your connection and try again.',
              actionLabel: 'Try again',
              onAction: _retry,
            );
          }
          final data = snapshot.data;
          if (data == null) {
            return _buildStateMessage(
              icon: Icons.search_off_rounded,
              title: 'Vendor not found',
              body: 'This vendor may have been removed or is not available right now.',
              actionLabel: 'Browse vendors',
              onAction: () => context.go('/vendors'),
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

  Widget _buildContent(_VendorDetailData data) {
    final vendor = data.vendor;
    final isDesktop = MediaQuery.of(context).size.width >= 960;
    final images = vendor.portfolioImages ?? const <String>[];
    final heroImage = images.isNotEmpty ? images.first : null;
    final rating = vendor.rating;
    final hasRating = rating != null && rating > 0;
    final crew = vendor.coreCrewHeadcount;
    final setup = vendor.setupLeadTimeHours;
    final power = vendor.maxPowerDrawKva;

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
                          vendor.verified
                              ? 'Verified partner'
                              : 'Listed partner',
                          vendor.verified
                              ? AppColors.success
                              : AppColors.textSecondary,
                          vendor.verified
                              ? Icons.verified_outlined
                              : Icons.storefront_outlined,
                        ),
                        if (data.categoryNames.isNotEmpty)
                          Text(
                            data.categoryNames.join(' · '),
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 13,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        if (hasRating)
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.star_rounded,
                                size: 16,
                                color: AppColors.primary,
                              ),
                              const SizedBox(width: 3),
                              Text(
                                rating.toStringAsFixed(1),
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      vendor.businessName,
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
                      vendor.description?.trim().isNotEmpty == true
                          ? vendor.description!.trim()
                          : 'This partner has not added a description yet. Send an enquiry to ask about their work and availability.',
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
                          Icons.payments_outlined,
                          'Indicative pricing',
                          _dayRateLabel(vendor.baseDayRatePaise),
                        ),
                        if (crew != null && crew > 0)
                          _factTile(
                            Icons.groups_outlined,
                            'Core crew',
                            '$crew ${crew == 1 ? 'person' : 'people'}',
                          ),
                        if (setup != null && setup > 0)
                          _factTile(
                            Icons.schedule_outlined,
                            'Setup lead time',
                            '${setup.toStringAsFixed(setup == setup.roundToDouble() ? 0 : 1)} hours',
                          ),
                        if (power != null && power > 0)
                          _factTile(
                            Icons.bolt_outlined,
                            'Power available',
                            '${power.toStringAsFixed(power == power.roundToDouble() ? 0 : 1)} kVA',
                          ),
                      ],
                    ),
                    const SizedBox(height: 26),
                    const Text(
                      'Verification',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            vendor.verified
                                ? Icons.verified_user_outlined
                                : Icons.info_outline_rounded,
                            size: 18,
                            color: vendor.verified
                                ? AppColors.success
                                : AppColors.textSecondary,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              vendor.verified
                                  ? 'Eventalogy has reviewed this partner\'s business details.'
                                  : 'This partner\'s business details have not been verified yet. Confirm credentials and terms directly before booking.',
                              style: const TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 13,
                                height: 1.45,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 26),
                    const Text(
                      'Portfolio',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 10),
                    if (images.isEmpty)
                      const Text(
                        'No portfolio images have been published yet.',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 13.5,
                          height: 1.45,
                        ),
                      )
                    else
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: images.length,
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
                            appImageUrl(images[index]),
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) =>
                                Container(color: AppColors.surfaceLighter),
                          ),
                        ),
                      ),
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
                        'Services, pricing and availability are confirmed by the partner in a written quote before you book.',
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
                        key: const Key('vendor_add_to_plan_btn'),
                        onPressed: () => _addToPlan(vendor),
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
                        key: const Key('vendor_add_to_shortlist_btn'),
                        onPressed: () => _addToShortlist(vendor),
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
        Icons.groups_outlined,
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

class _VendorDetailData {
  final VendorModel vendor;
  final List<String> categoryNames;

  const _VendorDetailData({required this.vendor, required this.categoryNames});
}
