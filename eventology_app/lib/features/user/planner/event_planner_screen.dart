import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../services/firestore/catalog_repository.dart';
import '../../../services/firestore/package_repository.dart';
import '../../../models/event_type_model.dart';
import '../../../models/package_model.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';

class EventPlannerScreen extends StatelessWidget {
  final String eventTypeId;

  const EventPlannerScreen({super.key, required this.eventTypeId});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        title: const Text(
          'Production Packages',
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
          final eventType = snapshot.data;
          if (eventType == null) {
            return const Center(
              child: Text(
                'Event type not found',
                style: TextStyle(color: AppColors.textPrimary),
              ),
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
              final packages = packageSnapshot.data ?? [];
              if (packages.isEmpty) {
                return const Center(
                  child: Text(
                    'No packages available yet',
                    style: TextStyle(color: AppColors.textSecondary),
                  ),
                );
              }
              return SingleChildScrollView(
                padding: const EdgeInsets.symmetric(vertical: 28),
                child: ResponsiveWebContainer(
                  maxWidth: 1080,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        eventType.name,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                          letterSpacing: -0.3,
                        ),
                      ),
                      const SizedBox(height: 20),
                      ...packages.map(
                        (package) => Container(
                          margin: const EdgeInsets.only(bottom: 14),
                          padding: const EdgeInsets.all(20),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: AppColors.glassBorder),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      package.name,
                                      style: const TextStyle(
                                        fontSize: 17,
                                        fontWeight: FontWeight.w600,
                                        color: AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.surfaceLighter,
                                      borderRadius: BorderRadius.circular(6),
                                      border: Border.all(
                                        color: AppColors.glassBorder,
                                      ),
                                    ),
                                    child: const Text(
                                      'Curated',
                                      style: TextStyle(
                                        color: AppColors.textSecondary,
                                        fontSize: 11,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Text(
                                package.description ??
                                    'No description provided.',
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 13.5,
                                  height: 1.5,
                                ),
                              ),
                              const SizedBox(height: 18),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.end,
                                children: [
                                  ElevatedButton.icon(
                                    onPressed: () {
                                      context.push(
                                        '/ai-chat',
                                        extra: {
                                          'initialMessage':
                                              'I am interested in customizing and booking the "${package.name}" package for ${eventType.name}. Please show me what is included, estimated breakdown, and available venues.',
                                          'autoOpenWorkspace': true,
                                        },
                                      );
                                    },
                                    icon: const Icon(Icons.tune_rounded, size: 15),
                                    label: const Text('Customize'),
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: AppColors.primary,
                                      foregroundColor: Colors.black,
                                      elevation: 0,
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 16,
                                        vertical: 10,
                                      ),
                                    ),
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
            },
          );
        },
      ),
    );
  }
}
