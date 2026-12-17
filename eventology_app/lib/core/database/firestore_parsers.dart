import 'package:cloud_firestore/cloud_firestore.dart';

/// Shared defensive deserialization helpers for Firestore documents and maps.
class FirestoreParsers {
  FirestoreParsers._();

  /// Parses a Firestore [Timestamp] from a [Timestamp], [DateTime], ISO-8601 [String],
  /// epoch millisecond [int], or serialized `{_seconds, _nanoseconds}` [Map].
  static Timestamp? parseTimestamp(dynamic value) {
    if (value == null) return null;
    if (value is Timestamp) return value;
    if (value is DateTime) return Timestamp.fromDate(value);
    if (value is String) {
      final dt = DateTime.tryParse(value);
      if (dt != null) return Timestamp.fromDate(dt);
      return null;
    }
    if (value is int) {
      return Timestamp.fromMillisecondsSinceEpoch(value);
    }
    if (value is Map) {
      final seconds = value['_seconds'] ?? value['seconds'];
      final nanoseconds = value['_nanoseconds'] ?? value['nanoseconds'];
      if (seconds is num) {
        return Timestamp(
          seconds.toInt(),
          nanoseconds is num ? nanoseconds.toInt() : 0,
        );
      }
    }
    return null;
  }

  /// Parses a [Timestamp] or falls back to [Timestamp.now()].
  static Timestamp parseTimestampOrNow(dynamic value) {
    return parseTimestamp(value) ?? Timestamp.now();
  }

  /// Safely converts a dynamic value to `Map<String, dynamic>` if it is a [Map].
  static Map<String, dynamic>? parseMap(dynamic value) {
    if (value is Map<String, dynamic>) return value;
    if (value is Map) return Map<String, dynamic>.from(value);
    return null;
  }

  /// Safely converts a dynamic value to `Map<String, dynamic>`, returning `{}` otherwise.
  static Map<String, dynamic> parseMapOrEmpty(dynamic value) {
    return parseMap(value) ?? <String, dynamic>{};
  }

  /// Safely converts a dynamic [List] to `List<String>`, skipping null elements.
  static List<String> parseStringList(dynamic value) {
    if (value is! List) return <String>[];
    return value.where((e) => e != null).map((e) => e.toString()).toList();
  }

  /// Safely converts a dynamic [List] to nullable `List<String>`.
  static List<String>? parseNullableStringList(dynamic value) {
    if (value is! List) return null;
    return parseStringList(value);
  }

  static double parseDouble(dynamic value, [double fallback = 0.0]) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value.trim()) ?? fallback;
    return fallback;
  }

  static double? parseDoubleNullable(dynamic value) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value.trim());
    return null;
  }

  static int parseInt(dynamic value, [int fallback = 0]) {
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value.trim()) ?? fallback;
    return fallback;
  }

  static int? parseIntNullable(dynamic value) {
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value.trim());
    return null;
  }
}
