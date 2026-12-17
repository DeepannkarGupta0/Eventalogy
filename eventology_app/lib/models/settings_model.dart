import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class SettingModel {
  final String settingId;
  final Map<String, dynamic> value;
  final Timestamp updatedAt;

  const SettingModel({
    required this.settingId,
    required this.value,
    required this.updatedAt,
  });

  factory SettingModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return SettingModel(
      settingId: data['settingId']?.toString() ?? doc.id,
      value: FirestoreParsers.parseMapOrEmpty(data['value']),
      updatedAt: FirestoreParsers.parseTimestampOrNow(data['updatedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'settingId': settingId,
      'value': value,
      'updatedAt': updatedAt,
    };
  }

  SettingModel copyWith({
    String? settingId,
    Map<String, dynamic>? value,
    Timestamp? updatedAt,
  }) {
    return SettingModel(
      settingId: settingId ?? this.settingId,
      value: value ?? this.value,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
