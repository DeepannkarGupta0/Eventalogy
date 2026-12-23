import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:eventology_app/features/user/operations/screens/live_run_of_show_screen.dart';

import '../../../helpers/live_operations_test_helpers.dart';

void main() {
  group('Milestones 57 & 58: Curfew Recovery Sentinel & Call Sheet Export Widget Tests', () {
    testWidgets('1. Renders Curfew Sentinel and Export buttons in AppBar', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(1200, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final fake = FakeLiveOperationsClientService(
        sampleLiveSession('test-event-curfew-export-01'),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: LiveRunOfShowScreen(
            eventId: 'test-event-curfew-export-01',
            eventTitle: 'National AI Summit & Gala',
            service: fake,
          ),
        ),
      );

      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      expect(find.text('National AI Summit & Gala'), findsOneWidget);
      expect(find.byTooltip('Curfew Sentinel'), findsOneWidget);
      expect(find.byTooltip('Export Master Call Sheet'), findsOneWidget);
    });

    testWidgets(
      '2. Tapping Curfew Sentinel opens Curfew Recovery Assistant dialog and applies live updates',
      (tester) async {
        tester.view.physicalSize = const Size(1200, 900);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        final fake = FakeLiveOperationsClientService(
          sampleLiveSession('test-event-curfew-export-02'),
        );

        await tester.pumpWidget(
          MaterialApp(
            home: LiveRunOfShowScreen(
              eventId: 'test-event-curfew-export-02',
              service: fake,
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 500));

        await tester.tap(find.byTooltip('Curfew Sentinel'));
        await tester.pump();
        await tester.pumpAndSettle();

        expect(find.text('Curfew Recovery Sentinel'), findsOneWidget);
        expect(find.text('PROJECTED FINISH'), findsOneWidget);
        expect(find.text('RECOVERED FINISH'), findsOneWidget);
        expect(find.text('CURFEW LIMIT'), findsOneWidget);
        expect(find.text('23:00:00'), findsOneWidget);
        expect(find.text('Recommended Buffer Reductions:'), findsOneWidget);
        expect(find.text('Apply Curfew Compression'), findsOneWidget);

        await tester.tap(find.text('Apply Curfew Compression'));
        await tester.pumpAndSettle();

        expect(find.text('Call times updated for this show.'), findsOneWidget);
      },
    );

    testWidgets(
      '3. Export menu exposes CSV and PDF actions for live sessions',
      (tester) async {
        tester.view.physicalSize = const Size(1200, 900);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        final fake = FakeLiveOperationsClientService(
          sampleLiveSession('test-event-curfew-export-03'),
        );

        await tester.pumpWidget(
          MaterialApp(
            home: LiveRunOfShowScreen(
              eventId: 'test-event-curfew-export-03',
              service: fake,
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 500));

        await tester.tap(find.byTooltip('Export Master Call Sheet'));
        await tester.pumpAndSettle();

        expect(find.text('Export Call Sheet (PDF)'), findsOneWidget);
        expect(find.text('Export Cue Sheet (CSV)'), findsOneWidget);
        expect(find.text('Demo preview only'), findsNothing);
      },
    );

    testWidgets('4. Shows honest error state instead of a fake live session', (
      tester,
    ) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: LiveRunOfShowScreen(
            eventId: 'missing-live-event',
            service: null,
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 200));

      // Without credentials, the service cannot fetch a session; no demo data appears.
      expect(find.text('DEMO PREVIEW'), findsNothing);
      expect(find.text('CUE-01'), findsNothing);
    });
  });
}
