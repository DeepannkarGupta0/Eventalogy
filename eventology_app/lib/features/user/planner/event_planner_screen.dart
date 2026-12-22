import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../models/event_type_model.dart';
import '../../../models/package_model.dart';
import '../../../services/firestore/catalog_repository.dart';
import '../../../services/firestore/package_repository.dart';

class EventPlannerScreen extends StatelessWidget {
  final String eventTypeId;

  const EventPlannerScreen({super.key, required this.eventTypeId});

  String _formatInr(double amount) {
    return '₹${NumberFormat('#,##,###', 'en_IN').format(amount.round())}';
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        title: const Text(
          'Packages',
          style: TextStyle(
            fontSize: 16,
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.glassBorder),
        ),
      ),
      body: FutureBuilder<EventTypeModel?>(
        future: CatalogRepository.getEventType(eventTypeId),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            );
          }
          if (snapshot.hasError) {
            return _buildErrorState(
              context,
              message: "Couldn't load this event type. Check your connection and try again.",
            );
          }
          final eventType = snapshot.data;
          if (eventType == null) {
            return _buildErrorState(
              context,
              message: 'This event type is no longer available.',
            );
          }
          return StreamBuilder<List<PackageModel>>(
            stream: PackageRepository.streamActivePackages(),
            builder: (context, packageSnapshot) {
              if (packageSnapshot.connectionState == ConnectionState.waiting) {
                return const Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                );
              }
              if (packageSnapshot.hasError) {
                return _buildErrorState(
                  context,
                  message:
                      "Couldn't load packages right now. Please try again.",
                );
              }
              final allPackages =
                  packageSnapshot.data ?? const <PackageModel>[];
              final packages = allPackages
                  .where(
                    (p) =>
                        p.eventTypeId == null || p.eventTypeId == eventTypeId,
                  )
                  .toList();

              return SingleChildScrollView(
                padding: EdgeInsets.only(
                  top: isDesktop ? 32 : 20,
                  bottom: isDesktop ? 64 : 100,
                ),
                child: ResponsiveWebContainer(
                  maxWidth: 1040,
                  padding: EdgeInsets.symmetric(
                    horizontal: isDesktop ? 28 : 20,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 22,
                            height: 1.5,
                            color: AppColors.primary,
                          ),
                          const SizedBox(width: 10),
                          const Text(
                            'Event Packages',
                            style: TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Text(
                        eventType.name,
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: isDesktop ? 32 : 24,
                          fontWeight: FontWeight.w700,
                          letterSpacing: isDesktop ? -0.9 : -0.5,
                          height: 1.15,
                        ),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'Start with a ready package, or customize it with your date, guest count and services.',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 13.5,
                          height: 1.45,
                        ),
                      ),
                      const SizedBox(height: 22),
                      if (packages.isEmpty)
                        _buildEmptyState(context, eventType.name)
                      else
                        ...packages.map(
                          (pkg) => Padding(
                            padding: const EdgeInsets.only(bottom: 14),
                            child: _buildPackageCard(context, eventType, pkg),
                          ),
                        ),
                      const SizedBox(height: 8),
                      OutlinedButton.icon(
                        onPressed: () {
                          if (context.canPop()) {
                            context.pop();
                          } else {
                            context.go('/planner');
                          }
                        },
                        icon: const Icon(Icons.tune_rounded, size: 16),
                        label: const Text('Build a custom plan instead'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppColors.textPrimary,
                          side: const BorderSide(color: AppColors.glassBorder),
                          minimumSize: const Size(0, 46),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 18,
                            vertical: 13,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }

  Widget _buildPackageCard(
    BuildContext context,
    EventTypeModel eventType,
    PackageModel pkg,
  ) {
    final hasPrice = pkg.price > 0;
    final serviceCount = pkg.serviceIds.length;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  pkg.name.isNotEmpty ? pkg.name : 'Curated package',
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary,
                  ),
                ),
              ),
              if (hasPrice)
                Padding(
                  padding: const EdgeInsets.only(left: 12),
                  child: Text(
                    _formatInr(pkg.price),
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            pkg.description?.trim().isNotEmpty == true
                ? pkg.description!.trim()
                : 'A curated package for ${eventType.name.toLowerCase()} events.',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13.5,
              height: 1.5,
            ),
          ),
          if (serviceCount > 0) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                const Icon(
                  Icons.checklist_rounded,
                  size: 15,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(width: 6),
                Text(
                  '$serviceCount included service${serviceCount == 1 ? '' : 's'}',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: () {
                    context.push(
                      '/ai-chat',
                      extra: {
                        'initialMessage':
                            'I am interested in customizing and booking the "${pkg.name}" package for ${eventType.name}. Please show me what is included, estimated breakdown, and available venues.',
                        'autoOpenWorkspace': true,
                      },
                    );
                  },
                  icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                  label: const Text(
                    'Customize with AI',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 12,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(BuildContext context, String eventTypeName) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 22),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        children: [
          const Icon(
            Icons.layers_outlined,
            size: 28,
            color: AppColors.textSecondary,
          ),
          const SizedBox(height: 12),
          const Text(
            'No packages here yet',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'There are no ready packages for $eventTypeName yet. You can still build a custom plan in the Event Planner.',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorState(BuildContext context, {required String message}) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.cloud_off_rounded,
              size: 30,
              color: AppColors.textSecondary,
            ),
            const SizedBox(height: 12),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13.5,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 16),
            OutlinedButton(
              onPressed: () {
                if (context.canPop()) {
                  context.pop();
                } else {
                  context.go('/planner');
                }
              },
              child: const Text('Back to Event Planner'),
            ),
          ],
        ),
      ),
    );
  }
}
