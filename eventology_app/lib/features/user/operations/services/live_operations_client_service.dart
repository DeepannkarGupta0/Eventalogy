import 'dart:async';
import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../../../../core/config/api_config.dart';
import '../models/live_operations_models.dart';

/// Real backend client for live Run-of-Show operations.
/// Never fabricates a local demo session when the backend is unavailable.
class LiveOperationsClientService {
  final String baseUrl;
  final http.Client Function() _clientFactory;

  LiveOperationsClientService({
    String? baseUrl,
    http.Client Function()? clientFactory,
  }) : baseUrl = baseUrl ?? '${ApiConfig.baseUrl}/api/operations',
       _clientFactory = clientFactory ?? http.Client.new;

  Future<String?> _getToken() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user != null) {
      return user.getIdToken();
    }
    return null;
  }

  Never _throwResponse(http.Response response, String fallback) {
    String message = fallback;
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['error'] != null) {
        message = decoded['error'].toString();
      }
    } catch (_) {}
    if (response.statusCode == 404) {
      message = 'No live Run-of-Show session exists for this event yet. Create or sync a Run-of-Show first.';
    } else if (response.statusCode == 401 || response.statusCode == 403) {
      message = 'You do not have permission to operate this live show.';
    }
    throw Exception(message);
  }

  Future<Map<String, String>> _headers({bool json = true}) async {
    final token = await _getToken();
    return {
      if (json) 'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  Future<LiveOperationsSession> fetchSession(String eventId) async {
    final response = await _clientFactory()
        .get(
          Uri.parse('$baseUrl/session/${Uri.encodeComponent(eventId)}'),
          headers: await _headers(json: false),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not load the live show session.');
    }
    final decoded = jsonDecode(response.body);
    final sessionData = decoded is Map && decoded['session'] != null
        ? decoded['session']
        : decoded;
    if (sessionData is! Map) {
      throw Exception('The backend returned an invalid live session response.');
    }
    return LiveOperationsSession.fromJson(
      Map<String, dynamic>.from(sessionData),
    );
  }

  Stream<LiveOperationsSession> streamSession(String eventId) async* {
    final current = await fetchSession(eventId);
    yield current;

    final token = await _getToken();
    final request = http.Request(
      'GET',
      Uri.parse('$baseUrl/session/${Uri.encodeComponent(eventId)}/stream'),
    );
    request.headers['Accept'] = 'text/event-stream';
    request.headers['Cache-Control'] = 'no-cache';
    if (token != null) request.headers['Authorization'] = 'Bearer $token';

    try {
      final client = _clientFactory();
      final streamedResponse = await client.send(request);
      if (streamedResponse.statusCode != 200) {
        return;
      }
      await for (final line
          in streamedResponse.stream
              .transform(utf8.decoder)
              .transform(const LineSplitter())) {
        final trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        final jsonStr = trimmed.substring(5).trim();
        if (jsonStr.isEmpty) continue;
        try {
          final decoded = jsonDecode(jsonStr);
          if (decoded is Map && decoded['session'] != null) {
            yield LiveOperationsSession.fromJson(
              Map<String, dynamic>.from(decoded['session'] as Map),
            );
          }
        } catch (_) {
          // Ignore malformed SSE frames; next valid frame updates the session.
        }
      }
    } catch (_) {
      // Keep the already-fetched session; the screen can refresh manually.
    }
  }

  Future<LiveOperationsSession> triggerCue(
    String eventId,
    String cueNumber,
    String action,
  ) async {
    final response = await _clientFactory()
        .post(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/cue/${Uri.encodeComponent(cueNumber)}/trigger',
          ),
          headers: await _headers(),
          body: jsonEncode({'action': action}),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Cue trigger failed.');
    }
    final decoded = jsonDecode(response.body);
    return LiveOperationsSession.fromJson(
      Map<String, dynamic>.from(decoded['session'] as Map),
    );
  }

  Future<LiveOperationsSession> updateStationTelemetry(
    String eventId,
    String stationId,
    String status, {
    String? operatorName,
    String? activeIssue,
  }) async {
    final response = await _clientFactory()
        .post(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/station/${Uri.encodeComponent(stationId)}/telemetry',
          ),
          headers: await _headers(),
          body: jsonEncode({
            'status': status,
            if (operatorName != null) 'operatorName': operatorName,
            if (activeIssue != null) 'activeIssue': activeIssue,
          }),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not update crew station telemetry.');
    }
    final decoded = jsonDecode(response.body);
    return LiveOperationsSession.fromJson(
      Map<String, dynamic>.from(decoded['session'] as Map),
    );
  }

  Future<LiveOperationsSession> triggerSafetyHold(
    String eventId,
    String reason,
  ) async {
    final response = await _clientFactory()
        .post(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/safety-hold',
          ),
          headers: await _headers(),
          body: jsonEncode({'reason': reason}),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not engage the safety all-stop.');
    }
    final decoded = jsonDecode(response.body);
    return LiveOperationsSession.fromJson(
      Map<String, dynamic>.from(decoded['session'] as Map),
    );
  }

  Future<LiveOperationsSession> releaseSafetyHold(String eventId) async {
    final response = await _clientFactory()
        .post(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/release-hold',
          ),
          headers: await _headers(),
          body: jsonEncode({}),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not release the safety all-stop.');
    }
    final decoded = jsonDecode(response.body);
    return LiveOperationsSession.fromJson(
      Map<String, dynamic>.from(decoded['session'] as Map),
    );
  }

  Future<Map<String, dynamic>> fetchCurfewAnalysis(
    String eventId, {
    String curfewTime = '23:00:00',
  }) async {
    final response = await _clientFactory()
        .get(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/curfew-analysis?curfewTime=${Uri.encodeComponent(curfewTime)}',
          ),
          headers: await _headers(json: false),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not load curfew analysis.');
    }
    final decoded = jsonDecode(response.body);
    return decoded is Map
        ? Map<String, dynamic>.from(decoded['proposal'] as Map? ?? decoded)
        : <String, dynamic>{};
  }

  Future<LiveOperationsSession> applyCurfewCompression(
    String eventId, {
    String curfewTime = '23:00:00',
  }) async {
    final response = await _clientFactory()
        .post(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/curfew-compress',
          ),
          headers: await _headers(),
          body: jsonEncode({'curfewTime': curfewTime}),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not apply curfew compression.');
    }
    final decoded = jsonDecode(response.body);
    return LiveOperationsSession.fromJson(
      Map<String, dynamic>.from(decoded['session'] as Map),
    );
  }

  Future<String> exportCallSheetCsv(String eventId) async {
    final response = await _clientFactory()
        .get(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/export/csv',
          ),
          headers: await _headers(json: false),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not export the call sheet CSV.');
    }
    return response.body;
  }

  Future<Map<String, dynamic>> exportCallSheetPdf(
    String eventId, {
    String venueName = 'Main Stage Ballroom',
  }) async {
    final response = await _clientFactory()
        .get(
          Uri.parse(
            '$baseUrl/session/${Uri.encodeComponent(eventId)}/export/pdf?format=json&venueName=${Uri.encodeComponent(venueName)}',
          ),
          headers: await _headers(json: false),
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      _throwResponse(response, 'Could not export the call sheet PDF.');
    }
    return Map<String, dynamic>.from(jsonDecode(response.body) as Map);
  }
}
