import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:eventology_app/features/user/operations/models/live_operations_models.dart';
import 'package:eventology_app/features/user/operations/screens/live_run_of_show_screen.dart';
import 'package:eventology_app/features/user/operations/services/live_operations_client_service.dart';

class _FakeLiveService extends LiveOperationsClientService {
  final LiveOperationsSession session;
  _FakeLiveService(this.session);

  @override
  Future<LiveOperationsSession> fetchSession(String eventId) async => session;

  @override
  Stream<LiveOperationsSession> streamSession(String eventId) async* {
    yield session;
  }

  @override
  Future<LiveOperationsSession> triggerCue(
    String eventId,
    String cueNumber,
    String action,
  ) async => session;
}

class _MissingLiveService extends LiveOperationsClientService {
  @override
  Future<LiveOperationsSession> fetchSession(String eventId) async {
    throw Exception(
      'No live Run-of-Show session has been created for this event yet.',
    );
  }

  @override
  Stream<LiveOperationsSession> streamSession(String eventId) async* {
    yield await fetchSession(eventId);
  }
}

LiveOperationsSession _sampleSession(String eventId) {
  return LiveOperationsSession.fromJson({
    'sessionId': 'live-ros-$eventId',
    'eventId': eventId,
    'createdAtIso': '2026-12-23T10:00:00.000Z',
    'updatedAtIso': '2026-12-23T10:00:00.000Z',
    'isAllStopHeld': false,
    'currentCueIndex': 0,
    'currentCueNumber': 'CUE-01',
    'cues': [
      {
        'cueId': 'cue-01',
        'cueNumber': 'CUE-01',
        'act': 'doors_open',
        'title': 'Doors Open & Walk-in BGM',
        'scheduledTime': '18:00:00',
        'durationSeconds': 3600,
        'actionSummary': 'House doors open; ambient background music preset A',
        'audioCue': 'Walk-in Playlist A @ 65dB',
        'lightingCue': 'Preset 1: Warm Amber House Glow 40%',
        'videoCue': 'Static Sponsor Loop 4K',
        'operator': 'FOH Audio / Stage Manager',
        'executionStatus': 'STANDBY',
      },
      {
        'cueId': 'cue-02',
        'cueNumber': 'CUE-02',
        'act': 'act_1',
        'title': 'Opening Keynote',
        'scheduledTime': '19:00:00',
        'durationSeconds': 600,
        'actionSummary': 'Host takes the stage.',
        'audioCue': 'Mic 01 live',
        'lightingCue': 'Center podium spot',
        'videoCue': 'Opening title reel',
        'operator': 'Stage Manager',
        'executionStatus': 'PENDING',
      },
    ],
    'stations': {
      'foh_audio': {
        'stationId': 'foh_audio',
        'stationName': 'FOH Audio Mix',
        'department': 'audio',
        'operatorName': 'A1 Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'lighting_ld': {
        'stationId': 'lighting_ld',
        'stationName': 'Lighting Console',
        'department': 'lighting',
        'operatorName': 'Lead LD',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'video_director': {
        'stationId': 'video_director',
        'stationName': 'Video & LED Control',
        'department': 'video',
        'operatorName': 'V1 Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'stage_manager': {
        'stationId': 'stage_manager',
        'stationName': 'Stage Left Caller',
        'department': 'staging',
        'operatorName': 'Production Stage Manager',
        'status': 'STANDBY',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'rigging_lead': {
        'stationId': 'rigging_lead',
        'stationName': 'Rigging & Truss',
        'department': 'rigging',
        'operatorName': 'Head Rigger',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'catering_lead': {
        'stationId': 'catering_lead',
        'stationName': 'Banquet & Food',
        'department': 'catering',
        'operatorName': 'Catering Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'security_lead': {
        'stationId': 'security_lead',
        'stationName': 'Perimeter Safety',
        'department': 'security',
        'operatorName': 'Security Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
    },
  });
}

void main() {
  group('Milestone 51: LiveRunOfShowScreen Widget Tests', () {
    testWidgets(
      '1. Renders live session cues and cue cockpit from backend data',
      (tester) async {
        tester.view.physicalSize = const Size(1200, 1000);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());
        final fake = _FakeLiveService(_sampleSession('test-event-51'));

        await tester.pumpWidget(
          MaterialApp(
            home: LiveRunOfShowScreen(
              eventId: 'test-event-51',
              eventTitle: 'National Tech Summit Keynote Gala',
              service: fake,
            ),
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        expect(find.text('LIVE'), findsOneWidget);
        expect(find.text('DEMO PREVIEW'), findsNothing);
        expect(find.text('National Tech Summit Keynote Gala'), findsOneWidget);
        expect(find.text('LOCAL SMPTE'), findsOneWidget);
        expect(find.text('ALL-STOP'), findsOneWidget);
        expect(find.text('CUE-01'), findsAtLeastNWidgets(1));
        expect(find.text('Doors Open & Walk-in BGM'), findsAtLeastNWidgets(1));
        expect(find.text('STANDBY'), findsAtLeastNWidgets(1));
        expect(find.text('GO'), findsOneWidget);
        expect(find.text('COMPLETE'), findsOneWidget);
        expect(find.text('Audio Cue'), findsOneWidget);
        expect(find.text('Lighting Preset'), findsOneWidget);
        expect(find.text('Video Content'), findsOneWidget);
      },
    );

    testWidgets('2. Renders all 7 Production Crew Stations and telemetry', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(1200, 1000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());
      final fake = _FakeLiveService(_sampleSession('test-event-51'));

      await tester.pumpWidget(
        MaterialApp(
          home: LiveRunOfShowScreen(eventId: 'test-event-51', service: fake),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.text('CREW STATION TELEMETRY'), findsOneWidget);
      expect(find.text('FOH Audio Mix'), findsOneWidget);
      expect(find.text('Lighting Console'), findsOneWidget);
      expect(find.text('Video & LED Control'), findsOneWidget);
      expect(find.text('Stage Left Caller'), findsOneWidget);
      expect(find.text('Rigging & Truss'), findsOneWidget);
      expect(find.text('Banquet & Food'), findsOneWidget);
      expect(find.text('Perimeter Safety'), findsOneWidget);
    });

    testWidgets('3. Engaging Emergency All-Stop opens confirmation dialog', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(1200, 1000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());
      final fake = _FakeLiveService(_sampleSession('test-event-51'));

      await tester.pumpWidget(
        MaterialApp(
          home: LiveRunOfShowScreen(eventId: 'test-event-51', service: fake),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      await tester.tap(find.text('ALL-STOP'));
      await tester.pumpAndSettle();

      expect(find.text('EMERGENCY ALL-STOP'), findsOneWidget);
      expect(find.text('Emergency Hold Reason'), findsOneWidget);
      expect(find.text('ENGAGE ALL-STOP'), findsOneWidget);

      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(find.text('EMERGENCY ALL-STOP'), findsNothing);
    });

    testWidgets('4. Shows honest empty state instead of a fake demo session', (
      tester,
    ) async {
      final missing = _MissingLiveService();
      await tester.pumpWidget(
        MaterialApp(
          home: LiveRunOfShowScreen(eventId: 'missing-event', service: missing),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 200));

      expect(
        find.textContaining('No live Run-of-Show session'),
        findsOneWidget,
      );
      expect(find.text('Try again'), findsOneWidget);
      expect(find.text('DEMO PREVIEW'), findsNothing);
      expect(find.text('CUE-01'), findsNothing);
    });
  });
}
