import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:eventology_app/features/user/design/widgets/design_3d_viewer.dart';
import 'package:eventology_app/models/design_plan_model.dart';

DesignPlanModel _samplePlan() {
  return DesignPlanModel.fromJson({
    'designId': 'd1',
    'eventType': 'wedding',
    'eventTypeLabel': 'Wedding',
    'layoutMode': 'banquet',
    'guestCount': 40,
    'seatedCapacity': 48,
    'room': {
      'lengthM': 12.0,
      'widthM': 10.0,
      'ceilingHeightM': 3.5,
      'openSky': false,
      'areaM2': 120.0,
      'source': 'test',
    },
    'objects': [
      {
        'id': 'stage',
        'type': 'stage',
        'label': 'Main Stage',
        'layer': 'stage',
        'shape': 'rect',
        'x': 5.0,
        'y': 1.2,
        'width': 4.5,
        'depth': 2.0,
        'heightM': 0.6,
        'source': 'solver',
      },
      {
        'id': 'table-01',
        'type': 'round_table',
        'label': 'Round table 1 (8 seats)',
        'layer': 'seating',
        'shape': 'circle',
        'x': 3.0,
        'y': 6.0,
        'width': 1.8,
        'depth': 1.8,
        'heightM': 0.75,
        'source': 'solver',
        'metadata': {'seats': 8},
      },
    ],
    'exits': [
      {
        'id': 'exit-main',
        'label': 'Main Entrance',
        'wall': 'south',
        'positionM': 5.0,
        'widthM': 2.4,
        'source': 'assumed',
        'clearanceZone': {'x': 3.8, 'y': 11.0, 'width': 2.4, 'depth': 1.0},
      },
    ],
    'aisles': [
      {
        'id': 'aisle-rear',
        'label': 'Rear aisle',
        'type': 'perimeter_aisle',
        'x': 0,
        'y': 10.8,
        'width': 10.0,
        'depth': 1.2,
        'widthM': 1.2,
      },
    ],
    'validation': {'passed': true, 'issues': [], 'errorCount': 0, 'warningCount': 0},
    'bom': [],
    'assumptions': ['Test assumption'],
    'warnings': [],
    'version': 1,
    'revision': 1,
    'requiresReview': true,
    'downstreamStale': false,
    'staleArtifacts': [],
    'updatedAt': '2026-12-23T00:00:00.000Z',
    'disclaimer': 'Preliminary test plan.',
  });
}

void main() {
  test('DesignPlanModel parses plans, venues, events, kits and history', () {
    final plan = _samplePlan();
    expect(plan.lengthM, 12);
    expect(plan.widthM, 10);
    expect(plan.openSky, false);
    expect(plan.objects, hasLength(2));
    expect(plan.objects.last.seats, 8);
    expect(plan.validation.passed, true);

    final openPlan = DesignPlanModel.fromJson({
      'eventType': 'birthday',
      'eventTypeLabel': 'Birthday',
      'layoutMode': 'banquet',
      'room': {'lengthM': 20, 'widthM': 20, 'ceilingHeightM': null, 'openSky': true},
    });
    expect(openPlan.openSky, true);
    expect(openPlan.ceilingHeightM, isNull);

    final venue = DesignVenueOptionModel.fromJson({
      'venueId': 'v1',
      'name': 'Grand Hall',
      'lengthM': 30,
      'widthM': 24,
      'openSky': false,
    });
    expect(venue.venueId, 'v1');
    expect(venue.widthM, 24);

    final event = DesignEventOptionModel.fromJson({
      'eventId': 'e1',
      'title': 'Summit',
      'guestCount': 200,
      'eventType': 'corporate_conference',
    });
    expect(event.guestCount, 200);
    expect(event.eventType, 'corporate_conference');

    final kit = DesignKitModel.fromJson({
      'kitId': 'k1',
      'name': 'Table + Chairs',
      'items': [
        {'equipmentId': 'eq1', 'quantity': 1, 'name': 'Table'},
        {'equipmentId': 'eq2', 'quantity': 8, 'name': 'Chair'},
      ],
      'totalPricePaise': 190000,
      'hasUnpricedItems': false,
    });
    expect(kit.totalUnits, 9);
    expect(kit.totalPricePaise, 190000);

    final history = DesignHistoryEntryModel.fromJson({
      'entryId': 'h1',
      'designId': 'd1',
      'version': 2,
      'revision': 2,
      'label': 'Moved table',
      'createdAt': '2026-12-23T00:00:00.000Z',
    });
    expect(history.version, 2);
    expect(history.label, 'Moved table');
  });

  testWidgets('Design3DViewer renders preview and switches camera presets', (
    tester,
  ) async {
    final plan = _samplePlan();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(width: 700, height: 500, child: Design3DViewer(plan: plan)),
        ),
      ),
    );
    expect(find.byType(Design3DViewer), findsOneWidget);
    expect(find.textContaining('3D PREVIEW'), findsOneWidget);
    expect(find.text('Overview'), findsOneWidget);
    await tester.tap(find.text('Top'));
    await tester.pump();
    await tester.tap(find.text('Stage'));
    await tester.pump();
    expect(tester.takeException(), isNull);
  });
}
