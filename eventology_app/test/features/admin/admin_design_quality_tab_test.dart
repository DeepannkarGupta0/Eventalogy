import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:eventology_app/features/admin/admin_design_quality_tab.dart';
import 'package:eventology_app/services/design_api_service.dart';

void main() {
  testWidgets(
    'AdminDesignQualityTab renders latest evaluation + feedback and runs a new evaluation',
    (tester) async {
      var runCount = 0;
      final client = MockClient((request) async {
        final path = request.url.path;
        if (path.endsWith('/api/design/evaluate/latest')) {
          return http.Response(
            jsonEncode({
              'run': {
                'runId': 'eval_1',
                'runAt': '2026-12-23T10:00:00.000Z',
                'total': 9,
                'passedCount': 8,
                'averageScore': 88,
                'allPassed': false,
                'failureClusters': [
                  {'check': 'capacity', 'count': 1},
                ],
                'scenarios': [
                  {
                    'id': 'wedding_120',
                    'label': 'Wedding 120 guests',
                    'score': 80,
                    'passed': false,
                    'checks': [
                      {
                        'name': 'capacity',
                        'passed': false,
                        'detail': 'Seated capacity shortfall',
                      },
                    ],
                  },
                ],
              },
            }),
            200,
          );
        }
        if (path.endsWith('/api/design/feedback-summary')) {
          return http.Response(
            jsonEncode({
              'summary': {
                'total': 7,
                'byDecision': {'accepted': 4, 'edited': 2, 'rejected': 1},
                'topTags': [
                  {'tag': 'clear_layout', 'count': 3},
                ],
                'averageCritiqueScore': 82,
              },
            }),
            200,
          );
        }
        if (path.endsWith('/api/design/evaluate') && request.method == 'POST') {
          runCount++;
          return http.Response(
            jsonEncode({
              'run': {
                'runId': 'eval_2',
                'runAt': '2026-12-23T11:00:00.000Z',
                'total': 9,
                'passedCount': 9,
                'averageScore': 96,
                'allPassed': true,
                'failureClusters': [],
                'scenarios': [],
              },
            }),
            200,
          );
        }
        return http.Response(jsonEncode({'error': 'Not found'}), 404);
      });

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: AdminDesignQualityTab(
              apiService: DesignApiService(
                client: client,
                baseUrl: 'https://eventology.test/api/design',
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Space Planner quality'), findsOneWidget);
      expect(find.text('8 / 9 passed'), findsOneWidget);
      expect(find.text('Avg score 88'), findsOneWidget);
      expect(find.textContaining('capacity ×1'), findsOneWidget);
      expect(find.text('User feedback'), findsOneWidget);
      expect(find.text('Accepted: 4'), findsOneWidget);
      expect(find.textContaining('clear_layout'), findsOneWidget);
      expect(find.text('Wedding 120 guests'), findsOneWidget);

      await tester.tap(
        find.byKey(const Key('run_space_planner_evaluation_button')),
      );
      await tester.pumpAndSettle();
      expect(runCount, 1);
      expect(find.text('ALL PASSED'), findsOneWidget);
      expect(find.text('Avg score 96'), findsOneWidget);
    },
  );
}
