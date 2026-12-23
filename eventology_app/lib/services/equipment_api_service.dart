import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/equipment_item_model.dart';

class SpecDraftResult {
  final bool ok;
  final EquipmentItemModel? item;
  final List<String> missingFields;
  final String message;

  const SpecDraftResult({
    required this.ok,
    required this.item,
    required this.missingFields,
    required this.message,
  });
}

class EquipmentImportResult {
  final List<EquipmentItemModel> created;
  final List<Map<String, dynamic>> errors;
  final int totalRows;

  const EquipmentImportResult({
    required this.created,
    required this.errors,
    required this.totalRows,
  });
}

class EquipmentApiException implements Exception {
  final String message;
  final List<String> details;

  const EquipmentApiException(this.message, {this.details = const []});

  @override
  String toString() => message;
}

/// Admin → Equipment & Kits Library API client.
class EquipmentApiService {
  final http.Client _client;
  final String _baseUrl;

  EquipmentApiService({http.Client? client, String? baseUrl})
    : _client = client ?? http.Client(),
      _baseUrl = baseUrl ?? '${ApiConfig.baseUrl}/api/admin/equipment';

  static const _timeout = Duration(seconds: 45);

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
    final details = <String>[];
    try {
      final body = jsonDecode(res.body);
      if (body is Map) {
        if (body['error'] != null) message = body['error'].toString();
        if (body['errors'] is List) {
          details.addAll((body['errors'] as List).map((e) => e.toString()));
        }
      }
    } catch (_) {}
    if (res.statusCode == 401) message = 'Sign in again to manage equipment.';
    if (res.statusCode == 403)
      message = 'Admin access required for equipment changes.';
    throw EquipmentApiException(message, details: details);
  }

  Future<List<Map<String, dynamic>>> templates() async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/templates'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load equipment templates.');
    }
    final data = jsonDecode(res.body);
    final raw = data is Map && data['templates'] is List
        ? data['templates'] as List
        : const [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<List<EquipmentItemModel>> list({
    String? search,
    String? category,
    bool? verified,
    bool? active,
  }) async {
    final params = <String, String>{};
    if (search != null && search.trim().isNotEmpty)
      params['search'] = search.trim();
    if (category != null && category.trim().isNotEmpty)
      params['category'] = category.trim();
    if (verified != null) params['verified'] = verified.toString();
    if (active != null) params['active'] = active.toString();
    final uri = Uri.parse(_baseUrl)
        .replace(queryParameters: params.isEmpty ? null : params);
    final res = await _client
        .get(uri, headers: await _headers(json: false))
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load the equipment library.');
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

  Future<EquipmentItemModel> create(Map<String, dynamic> payload) async {
    final res = await _client
        .post(
          Uri.parse(_baseUrl),
          headers: await _headers(),
          body: jsonEncode(payload),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not save equipment item.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return EquipmentItemModel.fromJson(
      Map<String, dynamic>.from(data['item'] as Map),
    );
  }

  Future<EquipmentItemModel> update(
    String equipmentId,
    Map<String, dynamic> payload,
  ) async {
    final res = await _client
        .patch(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(equipmentId)}'),
          headers: await _headers(),
          body: jsonEncode(payload),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not update equipment item.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return EquipmentItemModel.fromJson(
      Map<String, dynamic>.from(data['item'] as Map),
    );
  }

  Future<void> delete(String equipmentId) async {
    final res = await _client
        .delete(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(equipmentId)}'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not delete equipment item.');
    }
  }

  Future<List<EquipmentKitModel>> listKits() async {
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
        .map((e) => EquipmentKitModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<EquipmentKitModel> createKit(Map<String, dynamic> payload) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/kits'),
          headers: await _headers(),
          body: jsonEncode(payload),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not save equipment kit.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return EquipmentKitModel.fromJson(
      Map<String, dynamic>.from(data['kit'] as Map),
    );
  }

  Future<EquipmentKitModel> updateKit(
    String kitId,
    Map<String, dynamic> payload,
  ) async {
    final res = await _client
        .patch(
          Uri.parse('$_baseUrl/kits/${Uri.encodeComponent(kitId)}'),
          headers: await _headers(),
          body: jsonEncode(payload),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not update equipment kit.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return EquipmentKitModel.fromJson(
      Map<String, dynamic>.from(data['kit'] as Map),
    );
  }

  Future<void> deleteKit(String kitId) async {
    final res = await _client
        .delete(
          Uri.parse('$_baseUrl/kits/${Uri.encodeComponent(kitId)}'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not delete equipment kit.');
    }
  }

  Future<SpecDraftResult> draftFromSpec(String text) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/spec-draft'),
          headers: await _headers(),
          body: jsonEncode({'text': text}),
        )
        .timeout(_timeout);
    if (res.statusCode == 422) {
      String message = 'Could not read required fields from the spec text.';
      final missing = <String>[];
      try {
        final body = jsonDecode(res.body);
        if (body is Map) {
          if (body['error'] != null) message = body['error'].toString();
          if (body['missingFields'] is List) {
            missing.addAll(
              (body['missingFields'] as List).map((e) => e.toString()),
            );
          }
        }
      } catch (_) {}
      return SpecDraftResult(
        ok: false,
        item: null,
        missingFields: missing,
        message: message,
      );
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not extract a draft from the spec text.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final item = data['item'] is Map
        ? EquipmentItemModel.fromJson(
            Map<String, dynamic>.from(data['item'] as Map),
          )
        : null;
    return SpecDraftResult(
      ok: item != null,
      item: item,
      missingFields: const [],
      message: (data['message'] ?? 'Draft created. Review before approval.')
          .toString(),
    );
  }

  Future<SpecDraftResult> draftFromSpecFile({
    required String fileName,
    required String mimeType,
    required String base64Data,
  }) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/spec-file-draft'),
          headers: await _headers(),
          body: jsonEncode({
            'fileName': fileName,
            'mimeType': mimeType,
            'dataBase64': base64Data,
          }),
        )
        .timeout(const Duration(seconds: 90));
    if (res.statusCode == 422 || res.statusCode == 413) {
      String message = 'Could not read required fields from the spec file.';
      final missing = <String>[];
      try {
        final body = jsonDecode(res.body);
        if (body is Map) {
          if (body['error'] != null) message = body['error'].toString();
          if (body['missingFields'] is List) {
            missing.addAll(
              (body['missingFields'] as List).map((e) => e.toString()),
            );
          }
        }
      } catch (_) {}
      return SpecDraftResult(
        ok: false,
        item: null,
        missingFields: missing,
        message: message,
      );
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not extract a draft from the spec file.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final item = data['item'] is Map
        ? EquipmentItemModel.fromJson(
            Map<String, dynamic>.from(data['item'] as Map),
          )
        : null;
    return SpecDraftResult(
      ok: item != null,
      item: item,
      missingFields: const [],
      message: (data['message'] ?? 'Draft created. Review before approval.')
          .toString(),
    );
  }

  Future<EquipmentImportResult> importCsv(String csv) async {
    final res = await _client
        .post(
          Uri.parse('$_baseUrl/import'),
          headers: await _headers(),
          body: jsonEncode({'csv': csv}),
        )
        .timeout(const Duration(seconds: 90));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not import CSV.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return EquipmentImportResult(
      created: (data['created'] is List)
          ? (data['created'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      EquipmentItemModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      errors: (data['errors'] is List)
          ? (data['errors'] as List)
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
          : const [],
      totalRows: data['totalRows'] is num
          ? (data['totalRows'] as num).toInt()
          : 0,
    );
  }
}
