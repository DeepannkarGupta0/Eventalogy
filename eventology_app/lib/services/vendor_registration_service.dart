import 'dart:async';
import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';

/// Registers a vendor profile through the backend so server-side custom claims
/// (role: vendor, vendorId) are granted together with the Firestore document.
class VendorRegistrationService {
  static const Duration _timeout = Duration(seconds: 45);

  static Future<String> registerVendor(
    Map<String, dynamic> fields, {
    http.Client? client,
  }) async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw Exception('Please sign in to continue.');
    }
    final token = await user.getIdToken();
    if (token == null || token.isEmpty) {
      throw Exception('Please sign in again to continue.');
    }

    final httpClient = client ?? http.Client();
    try {
      final response = await httpClient
          .post(
            Uri.parse('${ApiConfig.baseUrl}/api/auth/register-vendor'),
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $token',
            },
            body: jsonEncode(fields),
          )
          .timeout(_timeout);

      final body = _decodeBody(response.body);
      if (response.statusCode == 200 || response.statusCode == 201) {
        final vendorId = body['vendorId']?.toString() ?? '';
        if (vendorId.isEmpty) {
          throw Exception('Your partner profile could not be confirmed.');
        }
        // Refresh the ID token so the new custom claims apply immediately.
        await user.getIdToken(true);
        return vendorId;
      }
      throw Exception(_friendlyError(response.statusCode, body['error']));
    } on TimeoutException {
      throw Exception(
        'The server took too long to respond. Check your connection and try again.',
      );
    } on Exception {
      rethrow;
    } catch (_) {
      throw Exception(
        "Couldn't reach the server. Check your connection and try again.",
      );
    } finally {
      if (client == null) httpClient.close();
    }
  }

  /// Ensures an existing vendor document gets the vendor custom claim.
  static Future<bool> syncVendorRole({http.Client? client}) async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) return false;
    final token = await user.getIdToken();
    if (token == null || token.isEmpty) return false;

    final httpClient = client ?? http.Client();
    try {
      final response = await httpClient
          .post(
            Uri.parse('${ApiConfig.baseUrl}/api/auth/vendor-role'),
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $token',
            },
          )
          .timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        await user.getIdToken(true);
        return true;
      }
      return false;
    } catch (_) {
      return false;
    } finally {
      if (client == null) httpClient.close();
    }
  }

  static Map<String, dynamic> _decodeBody(String raw) {
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) return decoded;
      return const {};
    } catch (_) {
      return const {};
    }
  }

  static String _friendlyError(int status, Object? serverMessage) {
    final message = serverMessage?.toString().trim() ?? '';
    if (status == 409) {
      return 'A vendor account already exists for this login. Sign in to open it.';
    }
    if (status == 401 || status == 403) {
      return 'Your session expired. Sign in again and retry.';
    }
    if (message.isNotEmpty) return message;
    return "Couldn't save your partner profile. Check your connection and try again.";
  }
}
