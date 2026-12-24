import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';

/// First-party client for the plan approval gate and shortlist APIs.
///
/// Enquiries are dispatched to venues/vendors by the backend only after one
/// admin approval. The app never writes enquiry records directly.
class PlanApprovalApiService {
  final http.Client _client;
  final String _baseUrl;
  final Future<String?> Function()? _tokenProvider;

  PlanApprovalApiService({
    http.Client? client,
    String? baseUrl,
    Future<String?> Function()? tokenProvider,
  })  : _client = client ?? http.Client(),
        _baseUrl = baseUrl ?? ApiConfig.baseUrl,
        _tokenProvider = tokenProvider;

  Future<String?> _token() async {
    if (_tokenProvider != null) return _tokenProvider();
    try {
      return await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {
      return null;
    }
  }

  Future<Map<String, String>> _headers() async {
    final token = await _token();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  String _error(http.Response res, String fallback) {
    try {
      final body = jsonDecode(res.body);
      if (body is Map && body['error'] != null) return body['error'].toString();
    } catch (_) {}
    return fallback;
  }

  Future<Map<String, dynamic>> _decode(http.Response res, String fallback) async {
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(_error(res, fallback));
    }
    if (res.body.trim().isEmpty) return <String, dynamic>{};
    final body = jsonDecode(res.body);
    return body is Map ? Map<String, dynamic>.from(body) : <String, dynamic>{};
  }

  // ── Shortlist ────────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> listShortlist() async {
    final res = await _client
        .get(Uri.parse('$_baseUrl/api/shortlist'), headers: await _headers())
        .timeout(const Duration(seconds: 20));
    final body = await _decode(res, 'Could not load shortlist.');
    final items = body['items'];
    return items is List
        ? items.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
  }

  Future<Map<String, dynamic>> addToShortlist({
    required String type,
    required String itemId,
    required String name,
    String city = '',
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/api/shortlist'),
          headers: await _headers(),
          body: jsonEncode({
            'type': type,
            'itemId': itemId,
            'name': name,
            'city': city,
          }),
        )
        .timeout(const Duration(seconds: 20));
    final body = await _decode(res, 'Could not add to shortlist.');
    final item = body['item'];
    return item is Map ? Map<String, dynamic>.from(item) : <String, dynamic>{};
  }

  Future<void> removeFromShortlist(String type, String itemId) async {
    final res = await _client
        .delete(
          Uri.parse(
            '$_baseUrl/api/shortlist/$type/${Uri.encodeComponent(itemId)}',
          ),
          headers: await _headers(),
        )
        .timeout(const Duration(seconds: 20));
    await _decode(res, 'Could not remove from shortlist.');
  }

  // ── Plan approvals ───────────────────────────────────────────────────────

  Future<Map<String, dynamic>> submitPlanForApproval({
    required String conversationId,
    String? eventId,
    String? note,
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/api/plan-approvals'),
          headers: await _headers(),
          body: jsonEncode({
            'conversationId': conversationId,
            if (eventId != null && eventId.isNotEmpty) 'eventId': eventId,
            if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
          }),
        )
        .timeout(const Duration(seconds: 30));
    final body = await _decode(res, 'Could not submit plan for approval.');
    final approval = body['approval'];
    return approval is Map
        ? Map<String, dynamic>.from(approval)
        : <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> listMyApprovals() async {
    final res = await _client
        .get(Uri.parse('$_baseUrl/api/plan-approvals/mine'),
            headers: await _headers())
        .timeout(const Duration(seconds: 20));
    final body = await _decode(res, 'Could not load approvals.');
    final items = body['approvals'];
    return items is List
        ? items.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
  }

  Future<List<Map<String, dynamic>>> listApprovalsForAdmin({String? status}) async {
    final query = status == null || status.isEmpty ? '' : '?status=$status';
    final res = await _client
        .get(Uri.parse('$_baseUrl/api/plan-approvals/admin$query'),
            headers: await _headers())
        .timeout(const Duration(seconds: 20));
    final body = await _decode(res, 'Could not load plan approvals.');
    final items = body['approvals'];
    return items is List
        ? items.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
  }

  Future<Map<String, dynamic>> approvePlan(String approvalId, {String? note}) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/api/plan-approvals/admin/$approvalId/approve'),
          headers: await _headers(),
          body: jsonEncode({if (note != null && note.trim().isNotEmpty) 'note': note.trim()}),
        )
        .timeout(const Duration(seconds: 60));
    final body = await _decode(res, 'Could not approve plan.');
    final approval = body['approval'];
    return approval is Map
        ? Map<String, dynamic>.from(approval)
        : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> analyticsSummary({int days = 7}) async {
    final res = await _client
        .get(Uri.parse('$_baseUrl/api/analytics/admin/summary?days=$days'),
            headers: await _headers())
        .timeout(const Duration(seconds: 30));
    final body = await _decode(res, 'Could not load analytics summary.');
    final summary = body['summary'];
    return summary is Map
        ? Map<String, dynamic>.from(summary)
        : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> rejectPlan(String approvalId, {String? reason}) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/api/plan-approvals/admin/$approvalId/reject'),
          headers: await _headers(),
          body: jsonEncode(
            {if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim()},
          ),
        )
        .timeout(const Duration(seconds: 30));
    final body = await _decode(res, 'Could not reject plan.');
    final approval = body['approval'];
    return approval is Map
        ? Map<String, dynamic>.from(approval)
        : <String, dynamic>{};
  }
}
