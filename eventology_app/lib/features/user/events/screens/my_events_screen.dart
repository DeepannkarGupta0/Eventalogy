import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/responsive_web_container.dart';
import '../../../../core/widgets/web_nav_bar.dart';
import '../../../../models/events_model.dart';
import '../../../../services/auth_state_notifier.dart';
import '../../../../services/firestore/events_repository.dart';
import '../widgets/create_event_sheet.dart';

class MyEventsScreen extends StatefulWidget {
  const MyEventsScreen({super.key});

  @override
  State<MyEventsScreen> createState() => _MyEventsScreenState();
}

class _MyEventsScreenState extends State<MyEventsScreen> {
  int _reloadToken = 0;

  @override
  Widget build(BuildContext context) {
    final userId = authStateNotifier.userId;
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: isDesktop
          ? const WebNavBar(currentIndex: 4)
          : AppBar(
              backgroundColor: AppColors.background,
              elevation: 0,
              leading: IconButton(
                tooltip: 'Back',
                icon: const Icon(
                  Icons.arrow_back,
                  color: AppColors.textPrimary,
                ),
                onPressed: () {
                  if (context.canPop()) {
                    context.pop();
                  } else {
                    context.go('/home');
                  }
                },
              ),
              title: const Text(
                'Events',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              centerTitle: true,
              actions: [
                IconButton(
                  tooltip: 'New event',
                  icon: const Icon(Icons.add, color: AppColors.textPrimary),
                  onPressed: () => CreateEventSheet.show(context),
                ),
              ],
              bottom: const PreferredSize(
                preferredSize: Size.fromHeight(1),
                child: Divider(height: 1, color: AppColors.glassBorder),
              ),
            ),
      body: userId == null
          ? const Center(
              child: Text(
                'Sign in to view your events.',
                style: TextStyle(color: AppColors.textSecondary),
              ),
            )
          : StreamBuilder<List<EventModel>>(
              key: ValueKey(_reloadToken),
              stream: EventsRepository.streamUserEvents(userId),
              builder: (context, snapshot) {
                if (snapshot.hasError) {
                  return Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.cloud_off_rounded,
                            color: AppColors.textSecondary,
                            size: 36,
                          ),
                          const SizedBox(height: 12),
                          const Text(
                            "Couldn't load your events",
                            style: TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Check your connection and try again.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 13.5,
                            ),
                          ),
                          const SizedBox(height: 16),
                          OutlinedButton(
                            onPressed: () => setState(() => _reloadToken++),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppColors.textPrimary,
                              side: const BorderSide(
                                color: AppColors.glassBorder,
                              ),
                              minimumSize: const Size(0, 44),
                            ),
                            child: const Text('Try again'),
                          ),
                        ],
                      ),
                    ),
                  );
                }
                if (snapshot.connectionState == ConnectionState.waiting &&
                    !snapshot.hasData) {
                  return const Center(
                    child: CircularProgressIndicator(color: AppColors.primary),
                  );
                }

                final events = snapshot.data ?? [];
                if (events.isEmpty) {
                  return _buildEmptyState(context);
                }

                return SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(vertical: 28),
                  child: ResponsiveWebContainer(
                    maxWidth: 1080,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Expanded(
                              child: Text(
                                'Client Events',
                                style: TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 22,
                                  fontWeight: FontWeight.w600,
                                  letterSpacing: -0.3,
                                ),
                              ),
                            ),
                            if (isDesktop)
                              Text(
                                '${events.length} total',
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 13,
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 20),
                        ...events.map(
                          (event) => _buildEventRow(context, event),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
      floatingActionButton: isDesktop
          ? null
          : FloatingActionButton(
              tooltip: 'New event',
              onPressed: () => CreateEventSheet.show(context),
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              child: const Icon(Icons.add),
            ),
    );
  }

  Widget _buildEventRow(BuildContext context, EventModel event) {
    final dateStr = DateFormat('dd MMM yyyy').format(event.eventDate.toDate());
    final city = _humanizeLocation(event.locationId);
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: InkWell(
        onTap: () => context.push('/my-events/${event.eventId}'),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(18),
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
                                : 'Unnamed event',
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceLighter,
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(color: AppColors.glassBorder),
                          ),
                          child: Text(
                            _titleCase(event.status),
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 16,
                      runSpacing: 4,
                      children: [
                        Text(
                          dateStr,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 13,
                          ),
                        ),
                        Text(
                          city,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 13,
                          ),
                        ),
                        if (event.guestCount != null)
                          Text(
                            '${event.guestCount} guests',
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 13,
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              const Icon(
                Icons.arrow_forward_rounded,
                color: AppColors.textSecondary,
                size: 18,
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _humanizeLocation(String? raw) {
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
    return _titleCase(value);
  }

  String _titleCase(String value) {
    final cleaned = value.trim().replaceAll(RegExp(r'[_-]+'), ' ');
    if (cleaned.isEmpty) return 'Draft';
    return cleaned
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }

  Widget _buildEmptyState(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppColors.surface,
                border: Border.all(color: AppColors.glassBorder),
              ),
              child: const Icon(
                Icons.event_note_outlined,
                size: 32,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'No events yet',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 20,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Create a brief to plan venues, production needs and quotes.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 13.5),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: () => CreateEventSheet.show(context),
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(
                  horizontal: 22,
                  vertical: 14,
                ),
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
              ),
              child: const Text(
                'New event brief',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
