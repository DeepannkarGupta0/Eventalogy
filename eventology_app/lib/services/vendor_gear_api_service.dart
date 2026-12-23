import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/equipment_item_model.dart';
import 'equipment_api_service.dart';

class VendorGearException implements Exception {
  final String message;
  final String? code;

  const VendorGearException(this.message, {this.code});

  @override
  String toString() => message;
}

/// Vendor gear-list submissions. Endpoints live under /api/design/vendor/equipment.
class VendorGearApiService {
  final http.Client _client;
  final String _baseUrl;

  VendorGearApiService({http.Client? client, String? baseUrl})
    : _client = client ?? http.Client(),
      _baseUrl = baseUrl ?? '${ApiConfig.baseUrl}/api/design/vendor/equipment';

  static const _timeout = Duration(seconds: 45);

  Future<Map<String, String>> _headers({bool json = true}) async {
    String? token;
    try {
      token = await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {}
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
    if (res.statusCode == 403) message = 'Vendor access required.';
    throw VendorGearException(message, code: code);
  }

  Future<List<Map<String, dynamic>>> templates() async {
    final res = await _client
        .get(
          Uri.parse('$_baseUrl/templates'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load equipment categories.');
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

  Future<List<EquipmentItemModel>> list() async {
    final res = await _client
        .get(Uri.parse(_baseUrl), headers: await _headers(json: false))
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not load your gear list.');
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

  Future<EquipmentItemModel> submit(Map<String, dynamic> payload) async {
    final res = await _client
        .post(
          Uri.parse(_baseUrl),
          headers: await _headers(),
          body: jsonEncode(payload),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not submit equipment for review.');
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
      _throwHttp(res, 'Could not update this equipment submission.');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return EquipmentItemModel.fromJson(
      Map<String, dynamic>.from(data['item'] as Map),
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
      _throwHttp(res, 'Could not import your gear CSV.');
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

  Future<void> delete(String equipmentId) async {
    final res = await _client
        .delete(
          Uri.parse('$_baseUrl/${Uri.encodeComponent(equipmentId)}'),
          headers: await _headers(json: false),
        )
        .timeout(_timeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwHttp(res, 'Could not delete this equipment submission.');
    }
  }
}
