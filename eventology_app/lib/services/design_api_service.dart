import 'dart:convert';
import 'dart:typed_data';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/design_plan_model.dart';
import '../models/equipment_item_model.dart';

class DesignApiException implements Exception {
  final String message;
  final String? code;

  const DesignApiException(this.message, {this.code});

  @override
  String toString() => message;
}

class DesignMutationResult {
  final DesignPlanModel design;
  final String? historyEntryId;
  final String? previousEntryId;

  const DesignMutationResult({
    required this.design,
    this.historyEntryId,
    this.previousEntryId,
  });
}

class DesignExportFile {
  final Uint8List bytes;
  final String mimeType;
  final String fileName;

  const DesignExportFile({
    required this.bytes,
    required this.mimeType,
    required this.fileName,
  });

  String get text => utf8.decode(bytes, allowMalformed: true);
}

/// Client for the deterministic 2D Space Planner API.
class DesignApiService {
  final http.Client _client;
  final String _baseUrl;

  DesignApiService({http.Client? client, String? baseUrl})
    : _client = client ?? http.Client(),
      _baseUrl = baseUrl ?? '${ApiConfig.baseUrl}/api/design';

  static const _timeout = Duration(seconds: 60);

  Future<String?> _token() async {
    try {
      return await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {
      return null;
    }
  }

  Future<Map<String, String>> _headers({bool json = true}) async {
    final token = await _token();
    return {
      if (json) 'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  Never _throwHttp(http.Response res, String fallback) {
    String message = fallback;
    String? code;
    try {
      final body = jsonDecode(res.body);
      if (body is Map) {
        if (body['error'] != null) message = body['error'].toString();
        if (body['code'] != null) code = body['code'].toString();
      }
    } catch (_) {}
    if (res.statusCode == 401) {
      message = 'Sign in to generate and edit space plans.';
    }
    if (res.statusCode == 403) {
      message = 'You do not have permission to edit this space plan.';
    }
    throw DesignApiException(message, code: code);
  }

  DesignMutationResult _parseMutation(String body) {
    final data = jsonDecode(body);
    if (data is! Map || data['design'] is! Map) {
      throw const DesignApiException(
        'The server returned an unexpected space plan response.',
      );
    }
    return DesignMutationResult(
      design: DesignPlanModel.fromJson(
        Map<String, dynamic>.from(data['design'] as Map),
      ),
      historyEntryId: data['historyEntryId']?.toString(),
      previousEntryId: data['previousEntryId']?.toString(),
    );
  }

  /// Measurement-first room draft for 2-4 room photos. Dimensions must be
  /// entered by the user first; the draft is never saved until confirmed.
  Future<Map<String, dynamic>> roomEstimateDraft({
    required double lengthM,
    required double widthM,
    double? ceilingHeightM,
    bool openSky = false,
    String shape = 'rect',
    double? notchWidthM,
    double? notchDepthM,
    required List<String> photos,
    String notes = '',
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/room-estimate'),
          headers: await _headers(),
          body: jsonEncode({
            'room': {
              'lengthM': lengthM,
              'widthM': widthM,
              if (openSky) 'openSky': true else 'ceilingHeightM': ceilingHeightM,
              'shape': shape,
              if (shape == 'l_shape')
                'notch': {'widthM': notchWidthM, 'depthM': notchDepthM},
            },
            'photos': photos.take(4).toList(),
            if (notes.trim().isNotEmpty) 'notes': notes.trim(),
          }),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not prepare the room draft.');
    }
    final data = jsonDecode(res.body);
    if (data is Map && data['draft'] is Map) {
      return Map<String, dynamic>.from(data['draft'] as Map);
    }
    return <String, dynamic>{};
  }

  Future<DesignMutationResult> generate(Map<String, dynamic> request) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/generate'),
          headers: await _headers(),
          body: jsonEncode(request),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not generate the space plan.');
    }
    return _parseMutation(res.body);
  }

  Future<DesignPlanModel> preview(Map<String, dynamic> request) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/preview'),
          headers: await _headers(),
          body: jsonEncode(request),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not preview the space plan.');
    }
    final data = jsonDecode(res.body);
    if (data is! Map || data['design'] is! Map) {
      throw const DesignApiException(
        'The server returned an unexpected space plan response.',
      );
    }
    return DesignPlanModel.fromJson(
      Map<String, dynamic>.from(data['design'] as Map),
    );
  }

  Future<List<EquipmentItemModel>> equipmentCatalog() async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/equipment'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load the verified equipment catalog.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['items'] is List
        ? data['items'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map((e) => EquipmentItemModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<Map<String, dynamic>> aiReview(String designId) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/ai-review'),
          headers: await _headers(),
          body: jsonEncode({}),
        )
        .timeout(const Duration(seconds: 75));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not generate AI review ideas.');
    }
    final data = jsonDecode(res.body);
    if (data is Map && data['review'] is Map) {
      return Map<String, dynamic>.from(data['review'] as Map);
    }
    return <String, dynamic>{};
  }

  Future<Map<String, dynamic>> syncOperations(String designId) async {
    final res = await _client
        .post(
          Uri.parse(
            '$_baseUrl/${Uri.encodeComponent(designId)}/sync-operations',
          ),
          headers: await _headers(),
          body: jsonEncode({}),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not prepare logistics and review queue.');
    }
    final data = jsonDecode(res.body);
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> planDetails(String designId) async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/plan-details'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load stage plot and show flow.');
    }
    final data = jsonDecode(res.body);
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }

  Future<Map<String, dynamic>?> latestEvaluation() async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/evaluate/latest'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode == 404) return null;
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load the latest evaluation run.');
    }
    final data = jsonDecode(res.body);
    if (data is Map && data['run'] is Map) {
      return Map<String, dynamic>.from(data['run'] as Map);
    }
    return null;
  }

  Future<Map<String, dynamic>> runEvaluation() async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/evaluate'),
          headers: await _headers(),
          body: jsonEncode({}),
        )
        .timeout(const Duration(seconds: 90));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not run the golden evaluation.');
    }
    final data = jsonDecode(res.body);
    if (data is Map && data['run'] is Map) {
      return Map<String, dynamic>.from(data['run'] as Map);
    }
    throw const DesignApiException(
      'The server returned an unexpected evaluation response.',
    );
  }

  Future<Map<String, dynamic>> feedbackSummary() async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/feedback-summary'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load feedback summary.');
    }
    final data = jsonDecode(res.body);
    if (data is Map && data['summary'] is Map) {
      return Map<String, dynamic>.from(data['summary'] as Map);
    }
    return <String, dynamic>{};
  }

  Future<Map<String, dynamic>> createShareLink(
    String designId, {
    String permission = 'view',
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/share'),
          headers: await _headers(),
          body: jsonEncode({'permission': permission}),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not create a share link.');
    }
    final data = jsonDecode(res.body);
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> listShareLinks(String designId) async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/shares'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load share links.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['shares'] is List
        ? data['shares'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<void> revokeShareLink(String designId, String token) async {
    final res = await _client
        .delete(
          Uri.parse(
            '$_baseUrl/${Uri.encodeComponent(designId)}/shares/${Uri.encodeComponent(token)}',
          ),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not revoke the share link.');
    }
  }

  Future<List<Map<String, dynamic>>> listComments(String designId) async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/comments'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load comments.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['comments'] is List
        ? data['comments'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<Map<String, dynamic>> addComment(
    String designId, {
    required String text,
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/comments'),
          headers: await _headers(),
          body: jsonEncode({'text': text}),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not add the comment.');
    }
    final data = jsonDecode(res.body);
    return data is Map && data['comment'] is Map
        ? Map<String, dynamic>.from(data['comment'] as Map)
        : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> getSharedPlan(String token) async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/shared/${Uri.encodeComponent(token)}'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load the shared plan.');
    }
    final data = jsonDecode(res.body);
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> addSharedComment(
    String token, {
    required String authorName,
    required String text,
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/shared/${Uri.encodeComponent(token)}/comments'),
          headers: await _headers(),
          body: jsonEncode({'authorName': authorName, 'text': text}),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not add the comment.');
    }
    final data = jsonDecode(res.body);
    return data is Map && data['comment'] is Map
        ? Map<String, dynamic>.from(data['comment'] as Map)
        : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> submitFeedback(
    String designId, {
    required String decision,
    String? reason,
    List<String>? tags,
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/feedback'),
          headers: await _headers(),
          body: jsonEncode({
            'decision': decision,
            if (reason != null && reason.trim().isNotEmpty)
              'reason': reason.trim(),
            if (tags != null && tags.isNotEmpty) 'tags': tags,
          }),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not save feedback.');
    }
    final data = jsonDecode(res.body);
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }

  Future<List<DesignKitModel>> kits() async {
    final res = await _client
        .get(Uri.parse('$_baseUrl/kits'), headers: await _headers(json: false))
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load equipment kits.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['kits'] is List
        ? data['kits'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map((e) => DesignKitModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<List<DesignVenueOptionModel>> venues() async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/venues'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load venue spatial profiles.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['venues'] is List
        ? data['venues'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map(
          (e) => DesignVenueOptionModel.fromJson(Map<String, dynamic>.from(e)),
        )
        .toList();
  }

  Future<List<DesignEventOptionModel>> events() async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/events'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load your events.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['events'] is List
        ? data['events'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map(
          (e) => DesignEventOptionModel.fromJson(Map<String, dynamic>.from(e)),
        )
        .toList();
  }

  Future<List<DesignPlanModel>> list() async {
    final res = await _client
        .get(Uri.parse(_baseUrl), headers: await _headers(json: false))
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load saved space plans.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['designs'] is List
        ? data['designs'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map((e) => DesignPlanModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<DesignPlanModel> getDesign(String designId) async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load this space plan.');
    }
    final data = jsonDecode(res.body);
    if (data is! Map || data['design'] is! Map) {
      throw const DesignApiException(
        'The server returned an unexpected space plan response.',
      );
    }
    return DesignPlanModel.fromJson(
      Map<String, dynamic>.from(data['design'] as Map),
    );
  }

  Future<DesignMutationResult> revise(
    String designId,
    List<Map<String, dynamic>> operations, {
    int? expectedVersion,
    String? label,
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/revision'),
          headers: await _headers(),
          body: jsonEncode({
            'operations': operations,
            if (expectedVersion != null) 'expectedVersion': expectedVersion,
            if (label != null && label.trim().isNotEmpty) 'label': label.trim(),
          }),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not save this layout change.');
    }
    return _parseMutation(res.body);
  }

  Future<List<DesignHistoryEntryModel>> history(String designId) async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/history'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load saved revision history.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['entries'] is List
        ? data['entries'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map(
          (e) => DesignHistoryEntryModel.fromJson(Map<String, dynamic>.from(e)),
        )
        .toList();
  }

  Future<DesignMutationResult> restore(String designId, String entryId) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/restore'),
          headers: await _headers(),
          body: jsonEncode({'entryId': entryId}),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not restore that saved revision.');
    }
    return _parseMutation(res.body);
  }

  Future<void> delete(String designId) async {
    final res = await _client
        .delete(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not delete this space plan.');
    }
  }

  Future<DesignExportFile> export(String designId, String format) async {
    final uri = Uri.parse('$_baseUrl/${Uri.encodeComponent(designId)}/export')
        .replace(queryParameters: {'format': format});
    final res = await _client
        .get(uri, headers: await _headers(json: false))
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not export this space plan.');
    }
    final isJson = format == 'json' || format == 'scene3d' || format == '3d';
    final ext =
        format == 'png' || format == 'pdf' || format == 'dxf' || format == 'glb'
        ? format
        : isJson
        ? 'json'
        : 'svg';
    final mime = switch (format) {
      'png' => 'image/png',
      'pdf' => 'application/pdf',
      'dxf' => 'application/dxf',
      'glb' => 'model/gltf-binary',
      'json' || 'scene3d' || '3d' => 'application/json',
      _ => 'image/svg+xml',
    };
    return DesignExportFile(
      bytes: res.bodyBytes,
      mimeType: mime,
      fileName:
          'event-plan-${designId.isEmpty ? 'draft' : designId}-$format.$ext',
    );
  }
}
