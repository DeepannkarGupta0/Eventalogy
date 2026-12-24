import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:eventology_app/services/plan_approval_api_service.dart';

void main() {
  const baseUrl = 'https://api.test';

  PlanApprovalApiService serviceWith(
    Future<http.Response> Function(http.Request request) handler,
  ) {
    return PlanApprovalApiService(
      baseUrl: baseUrl,
      client: MockClient(handler),
      tokenProvider: () async => 'test-token',
    );
  }

  group('PlanApprovalApiService', () {
    test('adds a venue to shortlist with auth header and JSON body', () async {
      late http.Request captured;
      final api = serviceWith((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'item': {
              'type': 'venue',
              'itemId': 'venue_1',
              'name': 'Grand Palace',
              'city': 'Raipur',
            },
          }),
          201,
        );
      });

      final item = await api.addToShortlist(
        type: 'venue',
        itemId: 'venue_1',
        name: 'Grand Palace',
        city: 'Raipur',
      );

      expect(item['itemId'], 'venue_1');
      expect(captured.method, 'POST');
      expect(captured.url.toString(), '$baseUrl/api/shortlist');
      expect(captured.headers['Authorization'], 'Bearer test-token');
      final body = jsonDecode(captured.body) as Map<String, dynamic>;
      expect(body['type'], 'venue');
      expect(body['itemId'], 'venue_1');
    });

    test('lists shortlist items', () async {
      final api = serviceWith((request) async {
        expect(request.url.toString(), '$baseUrl/api/shortlist');
        return http.Response(
          jsonEncode({
            'success': true,
            'items': [
              {'type': 'vendor', 'itemId': 'v1', 'name': 'Royal Clicks'},
            ],
          }),
          200,
        );
      });

      final items = await api.listShortlist();
      expect(items, hasLength(1));
      expect(items.first['name'], 'Royal Clicks');
    });

    test('removes a shortlist item', () async {
      late http.Request captured;
      final api = serviceWith((request) async {
        captured = request;
        return http.Response(jsonEncode({'success': true, 'removed': true}), 200);
      });

      await api.removeFromShortlist('venue', 'venue_1');
      expect(captured.method, 'DELETE');
      expect(captured.url.toString(), '$baseUrl/api/shortlist/venue/venue_1');
    });

    test('submits a plan for admin approval', () async {
      late http.Request captured;
      final api = serviceWith((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'approval': {
              'approvalId': 'pa_1',
              'status': 'pending_admin_approval',
            },
          }),
          201,
        );
      });

      final approval = await api.submitPlanForApproval(
        conversationId: 'conv_1',
        note: 'Please review',
      );
      expect(approval['approvalId'], 'pa_1');
      expect(captured.url.toString(), '$baseUrl/api/plan-approvals');
      final body = jsonDecode(captured.body) as Map<String, dynamic>;
      expect(body['conversationId'], 'conv_1');
      expect(body['note'], 'Please review');
    });

    test('admin approves and dispatches inquiries', () async {
      late http.Request captured;
      final api = serviceWith((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'approval': {
              'approvalId': 'pa_1',
              'status': 'approved',
              'dispatchedEnquiryIds': ['e1', 'e2'],
            },
          }),
          200,
        );
      });

      final approval = await api.approvePlan('pa_1', note: 'Go ahead');
      expect(approval['status'], 'approved');
      expect(captured.url.toString(),
          '$baseUrl/api/plan-approvals/admin/pa_1/approve');
    });

    test('surfaces backend error message on failure', () async {
      final api = serviceWith((request) async {
        return http.Response(
          jsonEncode({
            'error': 'Admin authorization is required.',
            'code': 'PLAN_APPROVAL_ADMIN_REQUIRED',
          }),
          403,
        );
      });

      await expectLater(
        api.listApprovalsForAdmin(),
        throwsA(predicate((e) =>
            e.toString().contains('Admin authorization is required.'))),
      );
    });
  });
}
