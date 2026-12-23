import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/events_model.dart';
import '../../../../services/auth_state_notifier.dart';
import '../../../../services/firestore/events_repository.dart';

/// Entry screen for "Live run of show" from the profile menu: asks the user to
/// pick one of their events so live operations can load that event's session.
class LiveRunOfShowPickerScreen extends StatefulWidget {
  const LiveRunOfShowPickerScreen({super.key});

  @override
  State<LiveRunOfShowPickerScreen> createState() =>
      _LiveRunOfShowPickerScreenState();
}

class _LiveRunOfShowPickerScreenState extends State<LiveRunOfShowPickerScreen> {
  int _reloadToken = 0;

  @override
  Widget build(BuildContext context) {
    final userId = authStateNotifier.userId;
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
              context.go('/profile');
            }
          },
        ),
        title: const Text(
          'Live run of show',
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
      body: userId == null
          ? const Center(
              child: Text(
                'Sign in to open a live event run of show.',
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
                            style: TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 13.5,
                            ),
                          ),
                          const SizedBox(height: 14),
                          OutlinedButton(
                            onPressed: () => setState(() => _reloadToken++),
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
                final events = snapshot.data ?? const <EventModel>[];
                if (events.isEmpty) {
                  return Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.event_note_outlined,
                            size: 36,
                            color: AppColors.textSecondary,
                          ),
                          const SizedBox(height: 12),
                          const Text(
                            'No events yet',
                            style: TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Create an event first, then open its live run of show here.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 13.5,
                            ),
                          ),
                          const SizedBox(height: 16),
                          ElevatedButton(
                            onPressed: () => context.go('/my-events'),
                            child: const Text('Open my events'),
                          ),
                        ],
                      ),
                    ),
                  );
                }
                return ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    const Text(
                      'Choose an event',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'The live run of show loads the cue sheet for the event you pick.',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 14),
                    ...events.map(
                      (event) => Card(
                        color: AppColors.surface,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                          side: const BorderSide(color: AppColors.glassBorder),
                        ),
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 6,
                          ),
                          leading: const Icon(
                            Icons.live_tv_outlined,
                            color: AppColors.primary,
                          ),
                          title: Text(
                            event.title.isNotEmpty
                                ? event.title
                                : 'Untitled event',
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          subtitle: Text(
                            DateFormat('dd MMM yyyy')
                                .format(event.eventDate.toDate()),
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                            ),
                          ),
                          trailing: const Icon(
                            Icons.arrow_forward_rounded,
                            color: AppColors.textSecondary,
                            size: 18,
                          ),
                          onTap: () => context.push(
                            '/operations/live-ros',
                            extra: {
                              'eventId': event.eventId,
                              'eventTitle': event.title,
                            },
                          ),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
    );
  }
}
