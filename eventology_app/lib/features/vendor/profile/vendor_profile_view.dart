import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/utils/image_url.dart';
import '../../../models/vendor_model.dart';
import '../../../services/firestore/bookings_repository.dart';
import '../../../services/firestore/vendor_repository.dart';
import '../vendor_session.dart';

class VendorProfileView extends StatelessWidget {
  const VendorProfileView({super.key});

  Future<void> _showEditProfileDialog(
    BuildContext context,
    VendorModel vendor,
  ) async {
    final nameCtrl = TextEditingController(text: vendor.businessName);
    final descCtrl = TextEditingController(text: vendor.description);
    final priceCtrl = TextEditingController(
      text: vendor.basePrice != null
          ? vendor.basePrice!.toStringAsFixed(0)
          : '',
    );

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        title: const Text(
          'Edit Business Profile',
          style: TextStyle(color: AppColors.textPrimary),
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                style: const TextStyle(color: AppColors.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Business Name',
                  labelStyle: TextStyle(color: AppColors.textSecondary),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: descCtrl,
                maxLines: 3,
                style: const TextStyle(color: AppColors.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Description',
                  labelStyle: TextStyle(color: AppColors.textSecondary),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: priceCtrl,
                keyboardType: TextInputType.number,
                style: const TextStyle(color: AppColors.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Base day rate (INR)',
                  helperText: 'Used as your starting day rate in quotes.',
                  labelStyle: TextStyle(color: AppColors.textSecondary),
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Save'),
          ),
        ],
      ),
    );

    if (saved == true && context.mounted) {
      try {
        final parsedPrice = double.tryParse(priceCtrl.text.trim());
        await VendorRepository.updateVendorProfileFields(
          vendorId: vendor.vendorId,
          businessName: nameCtrl.text.trim().isNotEmpty
              ? nameCtrl.text.trim()
              : vendor.businessName,
          description: descCtrl.text.trim(),
          baseDayRatePaise: parsedPrice != null
              ? (parsedPrice * 100).round()
              : vendor.baseDayRatePaise,
        );
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Profile updated!'),
              backgroundColor: AppColors.success,
            ),
          );
        }
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                "Couldn't update your profile. Check your connection and try again.",
              ),
            ),
          );
        }
      }
    }
  }

  Future<void> _showAddPhotoDialog(
    BuildContext context,
    VendorModel vendor,
  ) async {
    final urlCtrl = TextEditingController();
    final added = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        title: const Text(
          'Add Portfolio Photo URL',
          style: TextStyle(color: AppColors.textPrimary),
        ),
        content: TextField(
          controller: urlCtrl,
          style: const TextStyle(color: AppColors.textPrimary),
          decoration: const InputDecoration(
            hintText: 'https://...',
            hintStyle: TextStyle(color: AppColors.textSecondary),
            labelText: 'Image URL',
            labelStyle: TextStyle(color: AppColors.textSecondary),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Add'),
          ),
        ],
      ),
    );

    final url = urlCtrl.text.trim();
    if (added == true && url.startsWith('http') && context.mounted) {
      try {
        final updated = [...vendor.mediaGallery, url];
        await VendorRepository.updateVendorProfileFields(
          vendorId: vendor.vendorId,
          portfolioImages: updated,
        );
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Portfolio photo added!'),
              backgroundColor: AppColors.success,
            ),
          );
        }
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text('Error: $e')));
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final vendor = VendorSession.of(context);

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header Image / Gallery
            Stack(
              children: [
                SizedBox(
                  height: 280,
                  width: double.infinity,
                  child: vendor.mediaGallery.isNotEmpty
                      ? Image.network(
                          appImageUrl(vendor.mediaGallery.first),
                          fit: BoxFit.cover,
                        )
                      : Container(color: AppColors.surface),
                ),
                Positioned(
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 140,
                  child: Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.bottomCenter,
                        end: Alignment.topCenter,
                        colors: [
                          AppColors.background,
                          AppColors.background.withValues(alpha: 0.0),
                        ],
                      ),
                    ),
                  ),
                ),
                Positioned(
                  top: 40,
                  right: 16,
                  child: IconButton(
                    icon: const Icon(Icons.edit, color: AppColors.textPrimary),
                    tooltip: 'Edit Profile',
                    onPressed: () => _showEditProfileDialog(context, vendor),
                  ),
                ),
              ],
            ),

            // Profile Info
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        height: 96,
                        width: 96,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: AppColors.background,
                            width: 4,
                          ),
                          color: AppColors.surfaceHighlight,
                          image: vendor.mediaGallery.length > 1
                              ? DecorationImage(
                                  image: NetworkImage(
                                    appImageUrl(vendor.mediaGallery[1]),
                                  ),
                                  fit: BoxFit.cover,
                                )
                              : (vendor.mediaGallery.isNotEmpty
                                    ? DecorationImage(
                                        image: NetworkImage(
                                          appImageUrl(
                                            vendor.mediaGallery.first,
                                          ),
                                        ),
                                        fit: BoxFit.cover,
                                      )
                                    : null),
                        ),
                        child: vendor.mediaGallery.isEmpty
                            ? const Icon(
                                Icons.business,
                                color: AppColors.textSecondary,
                                size: 32,
                              )
                            : null,
                      ),
                      Row(
                        children: [
                          Column(
                            children: [
                              StreamBuilder(
                                stream: BookingsRepository.streamVendorBookings(
                                  vendor.id,
                                ),
                                builder: (context, snap) {
                                  final count = snap.data?.length ?? 0;
                                  return Text(
                                    '$count',
                                    style: const TextStyle(
                                      fontSize: 18,
                                      fontWeight: FontWeight.bold,
                                      color: AppColors.textPrimary,
                                    ),
                                  );
                                },
                              ),
                              Text(
                                'BOOKINGS',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textPrimary.withValues(
                                    alpha: 0.6,
                                  ),
                                  letterSpacing: 1.2,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(width: 24),
                          Column(
                            children: [
                              if (vendor.rating != null && vendor.rating! > 0)
                                Row(
                                  children: [
                                    Text(
                                      vendor.rating!.toStringAsFixed(1),
                                      style: const TextStyle(
                                        fontSize: 18,
                                        fontWeight: FontWeight.bold,
                                        color: AppColors.textPrimary,
                                      ),
                                    ),
                                    const Icon(
                                      Icons.star,
                                      color: AppColors.primary,
                                      size: 16,
                                    ),
                                  ],
                                )
                              else
                                const Text(
                                  'New',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.textPrimary,
                                  ),
                                ),
                              Text(
                                vendor.rating != null && vendor.rating! > 0
                                    ? 'RATING'
                                    : 'NO RATINGS YET',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textPrimary.withValues(
                                    alpha: 0.6,
                                  ),
                                  letterSpacing: 1.2,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          vendor.businessName,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                            color: AppColors.textPrimary,
                          ),
                        ),
                      ),
                      if (vendor.verified) ...[
                        const SizedBox(width: 8),
                        const Icon(
                          Icons.verified,
                          color: AppColors.primary,
                          size: 20,
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Partner profile - ${vendor.categoryIds.length} ${vendor.categoryIds.length == 1 ? 'category' : 'categories'} listed',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 24),
                  const Text(
                    'ABOUT',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                      color: AppColors.textSecondary,
                      letterSpacing: 1.5,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    vendor.description ?? 'No description provided.',
                    style: const TextStyle(
                      fontSize: 14,
                      color: AppColors.textSecondary,
                      height: 1.6,
                    ),
                  ),
                  const SizedBox(height: 32),

                  // Base Price
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: AppColors.primary.withValues(alpha: 0.2),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'BASE PRICING',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                color: AppColors.primary,
                                letterSpacing: 1.2,
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.primary.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: const Text(
                                'BASE RATE',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.baseline,
                          textBaseline: TextBaseline.alphabetic,
                          children: [
                            Text(
                              vendor.basePrice != null
                                  ? '₹${vendor.basePrice!.toStringAsFixed(0)}'
                                  : 'On request',
                              style: const TextStyle(
                                fontSize: 28,
                                fontWeight: FontWeight.bold,
                                color: AppColors.textPrimary,
                              ),
                            ),
                            const SizedBox(width: 8),
                            if (vendor.basePrice != null)
                              const Text(
                                '/ per day',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          '*Pricing varies based on event size, location, and technical requirements. Contact for a custom quote.',
                          style: TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary,
                            height: 1.4,
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 32),
                  // Manage Portfolio / Upload Photos Button
                  const Text(
                    'PORTFOLIO',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                      color: AppColors.textSecondary,
                      letterSpacing: 1.5,
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () => _showAddPhotoDialog(context, vendor),
                      icon: const Icon(
                        Icons.add_photo_alternate,
                        color: Colors.black,
                      ),
                      label: const Text(
                        'Add Portfolio Photo',
                        style: TextStyle(
                          color: Colors.black,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                  ),

                  const SizedBox(height: 32),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: () async {
                        await FirebaseAuth.instance.signOut();
                      },
                      icon: const Icon(
                        Icons.logout,
                        color: AppColors.textPrimary,
                      ),
                      label: const Text(
                        'Sign Out',
                        style: TextStyle(color: AppColors.textPrimary),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: AppColors.glassBorder),
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                  ),

                  const SizedBox(height: 120), // Bottom nav padding
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
