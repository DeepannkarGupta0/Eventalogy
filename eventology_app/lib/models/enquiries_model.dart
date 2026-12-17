import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class EnquiryModel {
  final String enquiryId;
  final String eventId;
  final String customerId;
  final String vendorId;
  final String serviceId;
  final String message;
  final Map<String, dynamic>? requirements;
  final Timestamp requestedDate;
  final String status;
  final Timestamp createdAt;
  final Timestamp? updatedAt;

  const EnquiryModel({
    required this.enquiryId,
    required this.eventId,
    required this.customerId,
    required this.vendorId,
    required this.serviceId,
    required this.message,
    this.requirements,
    required this.requestedDate,
    required this.status,
    required this.createdAt,
    this.updatedAt,
  });

  factory EnquiryModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return EnquiryModel(
      enquiryId: data['enquiryId']?.toString() ?? doc.id,
      eventId: data['eventId']?.toString() ?? '',
      customerId: data['customerId']?.toString() ?? '',
      vendorId: data['vendorId']?.toString() ?? '',
      serviceId: data['serviceId']?.toString() ?? '',
      message: data['message']?.toString() ?? '',
      requirements: FirestoreParsers.parseMap(data['requirements']),
      requestedDate: FirestoreParsers.parseTimestampOrNow(data['requestedDate']),
      status: data['status']?.toString() ?? '',
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
      updatedAt: FirestoreParsers.parseTimestamp(data['updatedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'enquiryId': enquiryId,
      'eventId': eventId,
      'customerId': customerId,
      'vendorId': vendorId,
      'serviceId': serviceId,
      'message': message,
      if (requirements != null) 'requirements': requirements,
      'requestedDate': requestedDate,
      'status': status,
      'createdAt': createdAt,
      if (updatedAt != null) 'updatedAt': updatedAt,
    };
  }

  EnquiryModel copyWith({
    String? enquiryId,
    String? eventId,
    String? customerId,
    String? vendorId,
    String? serviceId,
    String? message,
    Map<String, dynamic>? requirements,
    Timestamp? requestedDate,
    String? status,
    Timestamp? createdAt,
    Timestamp? updatedAt,
  }) {
    return EnquiryModel(
      enquiryId: enquiryId ?? this.enquiryId,
      eventId: eventId ?? this.eventId,
      customerId: customerId ?? this.customerId,
      vendorId: vendorId ?? this.vendorId,
      serviceId: serviceId ?? this.serviceId,
      message: message ?? this.message,
      requirements: requirements ?? this.requirements,
      requestedDate: requestedDate ?? this.requestedDate,
      status: status ?? this.status,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  String get id => enquiryId;
  Timestamp get targetDate => requestedDate;
}
