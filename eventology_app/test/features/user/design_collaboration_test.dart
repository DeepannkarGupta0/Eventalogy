import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:eventology_app/features/user/design/screens/shared_design_plan_screen.dart';
import 'package:eventology_app/features/user/design/widgets/design_3d_viewer.dart';
import 'package:eventology_app/features/user/design/widgets/design_share_dialog.dart';
import 'package:eventology_app/models/design_plan_model.dart';
import 'package:eventology_app/services/design_api_service.dart';

Map<String, dynamic> _samplePlanJson({String designId = 'd_share_1'}) => {
  'designId': designId,
  'eventType': 'wedding',
  'eventTypeLabel': 'Wedding',
  'layoutMode': 'banquet',
  'eventTitle': 'Shared Wedding Plan',
  'guestCount': 80,
  'seatedCapacity': 96,
  'room': {
    'lengthM': 16.0,
    'widthM': 12.0,
    'ceilingHeightM': 3.5,
    'openSky': false,
    'areaM2': 192.0,
    'source': 'test',
  },
  'objects': [
    {
      'id': 'stage',
      'type': 'stage',
      'label': 'Stage',
      'layer': 'stage',
      'shape': 'rect',
      'x': 6.0,
      'y': 1.2,
      'width': 4.0,
      'depth': 2.0,
      'rotation': 0,
      'heightM': 0.6,
      'source': 'solver',
    },
    {
      'id': 'table-1',
      'type': 'round_table',
      'label': 'Round table 1',
      'layer': 'seating',
      'shape': 'circle',
      'x': 3.0,
      'y': 7.0,
      'width': 1.8,
      'depth': 1.8,
      'rotation': 0,
      'heightM': 0.75,
      'source': 'solver',
    },
    {
      'id': 'chair-1',
      'type': 'chair',
      'label': 'Chair 1',
      'layer': 'seating',
      'shape': 'rect',
      'x': 4.3,
      'y': 7.0,
      'width': 0.45,
      'depth': 0.45,
      'rotation': 90,
      'heightM': 0.85,
      'source': 'solver',
    },
  ],
  'exits': [],
  'aisles': [],
  'validation': {
    'passed': true,
    'issues': [],
    'errorCount': 0,
    'warningCount': 0,
  },
  'bom': [
    {
      'itemType': 'round_table',
      'label': 'Round table',
      'quantity': 1,
      'unit': 'unit',
      'unitPricePaise': 150000,
      'lineTotalPaise': 150000,
      'pricingStatus': 'catalog_priced',
      'source': 'catalog',
    },
  ],
  'assumptions': ['Preliminary test plan'],
  'warnings': [],
  'version': 2,
  'revision': 3,
  'requiresReview': true,
  'downstreamStale': false,
  'staleArtifacts': [],
  'updatedAt': '2026-12-24T00:00:00.000Z',
  'disclaimer': 'Preliminary planning only - not for construction.',
};

void main() {
  testWidgets(
    'Design3DViewer supports equipment-aware rendering and Walk mode',
    (tester) async {
      final plan = DesignPlanModel.fromJson(_samplePlanJson());
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SizedBox(
              width: 700,
              height: 500,
              child: Design3DViewer(plan: plan),
            ),
          ),
        ),
      );
      expect(find.textContaining('3D PREVIEW'), findsOneWidget);
      expect(find.text('Walk'), findsOneWidget);
      await tester.tap(find.text('Walk'));
      await tester.pump();
      expect(find.textContaining('WALKTHROUGH'), findsOneWidget);
      expect(find.text('Exit Walk'), findsOneWidget);
      await tester.tap(find.byTooltip('forward'));
      await tester.pump();
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('Exit Walk'));
      await tester.pump();
      expect(find.textContaining('3D PREVIEW'), findsOneWidget);
    },
  );

  testWidgets(
    'SharedDesignPlanScreen loads read-only plan and allows shared comments',
    (tester) async {
      tester.view.physicalSize = const Size(1200, 2600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      var commentPosts = 0;
      final client = MockClient((request) async {
        final path = request.url.path;
        if (request.method == 'GET' && path.endsWith('/shared/tok_share_1')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'permission': 'comment',
              'design': _samplePlanJson(),
              'details': {
                'critique': {'score': 88, 'grade': 'B'},
                'safety': {'status': 'preliminary_pass', 'findings': []},
                'runOfShow': {
                  'segments': [
                    {'startMin': 0, 'endMin': 30, 'label': 'Doors open'},
                  ],
                },
              },
              'comments': [
                {
                  'commentId': 'c1',
                  'authorId': 'u1',
                  'authorName': 'Venue Lead',
                  'text': 'Please keep the centre aisle wider.',
                  'createdAt': '2026-12-24T01:00:00.000Z',
                },
              ],
            }),
            200,
          );
        }
        if (request.method == 'POST' &&
            path.endsWith('/shared/tok_share_1/comments')) {
          commentPosts++;
          final body = jsonDecode(request.body);
          expect(body['authorName'], 'Priya');
          expect(body['text'], 'Works for us after checking exits.');
          return http.Response(
            jsonEncode({
              'success': true,
              'comment': {
                'commentId': 'c2',
                'authorId': 'share:tok_shar',
                'authorName': body['authorName'],
                'text': body['text'],
                'createdAt': '2026-12-24T02:00:00.000Z',
                'viaShare': true,
              },
            }),
            201,
          );
        }
        return http.Response(jsonEncode({'error': 'Not found'}), 404);
      });
      final api = DesignApiService(
        client: client,
        baseUrl: 'https://eventology.test/api/design',
      );
      await tester.pumpWidget(
        MaterialApp(
          home: SharedDesignPlanScreen(token: 'tok_share_1', apiService: api),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Shared Space Plan (Read-only)'), findsOneWidget);
      expect(find.text('Shared Wedding Plan'), findsOneWidget);
      expect(find.textContaining('Preliminary score 88/100'), findsOneWidget);
      expect(find.text('Venue Lead'), findsOneWidget);
      expect(find.textContaining('centre aisle wider'), findsOneWidget);
      expect(find.textContaining('Read-only view'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('shared_comment_name_input')),
        'Priya',
      );
      await tester.enterText(
        find.byKey(const Key('shared_comment_text_input')),
        'Works for us after checking exits.',
      );
      await tester.ensureVisible(
        find.byKey(const Key('shared_comment_submit_button')),
      );
      await tester.tap(find.byKey(const Key('shared_comment_submit_button')));
      await tester.pumpAndSettle();
      expect(commentPosts, 1);
      expect(
        find.textContaining('Works for us after checking exits.'),
        findsOneWidget,
      );
    },
  );

  testWidgets('DesignShareDialog lists links and creates a new share link', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 1600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    var created = 0;
    String? postedPermission;
    final client = MockClient((request) async {
      final path = request.url.path;
      if (request.method == 'GET' && path.endsWith('/d_share_1/shares')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'shares': [
              {
                'token': 'abcdef0123456789abcdef0123456789abcdef0123456789',
                'designId': 'd_share_1',
                'permission': 'view',
                'createdAt': '2026-12-24T01:00:00.000Z',
              },
            ],
          }),
          200,
        );
      }
      if (request.method == 'GET' && path.endsWith('/d_share_1/comments')) {
        return http.Response(
          jsonEncode({'success': true, 'comments': []}),
          200,
        );
      }
      if (request.method == 'POST' && path.endsWith('/d_share_1/share')) {
        created++;
        final body = jsonDecode(request.body);
        postedPermission = body['permission']?.toString();
        return http.Response(
          jsonEncode({
            'success': true,
            'share': {
              'token': '9999abcdef0123456789abcdef0123456789abcdef012345',
              'designId': 'd_share_1',
              'permission': 'comment',
              'createdAt': '2026-12-24T02:00:00.000Z',
            },
          }),
          201,
        );
      }
      return http.Response(jsonEncode({'error': 'Not found'}), 404);
    });
    final api = DesignApiService(
      client: client,
      baseUrl: 'https://eventology.test/api/design',
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DesignShareDialog(
            api: api,
            designId: 'd_share_1',
            planTitle: 'Shared Wedding Plan',
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Share & comments'), findsOneWidget);
    expect(find.textContaining('View only'), findsAtLeastNWidgets(1));
    expect(
      find.text(
        'No comments yet. Anyone with a comment-enabled link can leave a note here.',
      ),
      findsOneWidget,
    );

    await tester.tap(find.text('Allow comments'));
    await tester.pump();
    await tester.tap(find.byKey(const Key('create_share_link_button')));
    await tester.pumpAndSettle();
    expect(created, 1);
    expect(postedPermission, 'comment');
    await tester.drag(find.byType(ListView), const Offset(0, -250));
    await tester.pumpAndSettle();
    expect(find.textContaining('9999abcdef'), findsOneWidget);
  });
}
