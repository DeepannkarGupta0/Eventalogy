import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:eventology_app/services/analytics_service.dart';

void main() {
  group('AnalyticsService consent + first-party events', () {
    test('sends nothing until consent is granted', () async {
      final requests = <http.Request>[];
      AnalyticsService.instance.configureForTests(
        baseUrl: 'https://api.test',
        consent: false,
        client: MockClient((request) async {
          requests.add(request);
          return http.Response(jsonEncode({'success': true, 'accepted': 1}), 202);
        }),
      );

      await AnalyticsService.instance.track('page_view', page: '/browse');
      await AnalyticsService.instance.logScreen('/browse');
      expect(requests, isEmpty);

      await AnalyticsService.instance.setConsent(true);
      await AnalyticsService.instance.track('shortlist_added',
          page: '/venues/v1', properties: {'type': 'venue'});

      expect(requests, hasLength(2)); // replayed screen_view + shortlist_added
      final req = requests.last;
      expect(req.url.toString(), 'https://api.test/api/analytics/events');
      final body = jsonDecode(req.body) as Map<String, dynamic>;
      expect(body['name'], 'shortlist_added');
      expect(body['page'], '/venues/v1');
      expect(body['surface'], 'android');
      expect(body['sessionId'], isNotEmpty);
      expect((body['properties'] as Map)['type'], 'venue');
      expect(requests.first.body, contains('screen_view'));
    });

    test('tracks screen views after consent including last screen', () async {
      final requests = <http.Request>[];
      AnalyticsService.instance.configureForTests(
        baseUrl: 'https://api.test',
        consent: false,
        client: MockClient((request) async {
          requests.add(request);
          return http.Response(jsonEncode({'success': true}), 202);
        }),
      );

      await AnalyticsService.instance.logScreen('/plan-approvals');
      expect(requests, isEmpty);

      await AnalyticsService.instance.setConsent(true);
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(requests, isNotEmpty);
      final body = jsonDecode(requests.last.body) as Map<String, dynamic>;
      expect(body['name'], 'screen_view');
      expect(body['page'], '/plan-approvals');
    });
  });
}
