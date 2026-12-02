import 'package:cloud_firestore/cloud_firestore.dart';

class EventModel {
  final String eventId;
  final String customerId;
  final String eventTypeId;
  final String title;
  final Timestamp eventDate;
  final int? guestCount;
  final double? budget;
  final String? locationId;
  final String? venueId;
  final Map<String, dynamic>? requirements;
  final String status;
  final String? paymentStatus;
  final String? conversationId;
  final String? workflowId;
  final Timestamp createdAt;
  final Timestamp? updatedAt;

  const EventModel({
    required this.eventId,
    required this.customerId,
    required this.eventTypeId,
    required this.title,
    required this.eventDate,
    this.guestCount,
    this.budget,
    this.locationId,
    this.venueId,
    this.requirements,
    required this.status,
    this.paymentStatus,
    this.conversationId,
    this.workflowId,
    required this.createdAt,
    this.updatedAt,
  });

  static Timestamp? _parseTimestamp(dynamic value) {
    if (value is Timestamp) return value;
    if (value is String) {
      final dt = DateTime.tryParse(value);
      if (dt != null) return Timestamp.fromDate(dt);
    }
    return null;
  }

  factory EventModel.fromFirestore(DocumentSnapshot doc) {
    final data = doc.data() as Map<String, dynamic>? ?? {};
    final reqs = data['requirements'] != null && data['requirements'] is Map
        ? Map<String, dynamic>.from(data['requirements'] as Map)
        : null;
    return EventModel(
      eventId: data['eventId'] as String? ?? doc.id,
      customerId: (data['customerId'] as String?) ?? (data['userId'] as String?) ?? '',
      eventTypeId: data['eventTypeId'] as String? ?? '',
      title: data['title'] as String? ?? '',
      eventDate: _parseTimestamp(data['eventDate']) ?? Timestamp.now(),
      guestCount: (data['guestCount'] as num?)?.toInt(),
      budget: (data['budget'] as num?)?.toDouble(),
      locationId: data['locationId'] as String?,
      venueId: data['venueId'] as String?,
      requirements: reqs,
      status: data['status'] as String? ?? '',
      paymentStatus: data['paymentStatus'] as String?,
      conversationId: data['conversationId'] as String? ?? (reqs?['conversationId'] as String?),
      workflowId: data['workflowId'] as String? ?? (reqs?['workflowId'] as String?),
      createdAt: _parseTimestamp(data['createdAt']) ?? Timestamp.now(),
      updatedAt: _parseTimestamp(data['updatedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'eventId': eventId,
      'customerId': customerId,
      'userId': customerId, // maintain dual query compatibility for security & repository filters
      'eventTypeId': eventTypeId,
      'title': title,
      'eventDate': eventDate,
      if (guestCount != null) 'guestCount': guestCount,
      if (budget != null) 'budget': budget,
      if (locationId != null) 'locationId': locationId,
      if (venueId != null) 'venueId': venueId,
      if (requirements != null) 'requirements': requirements,
      'status': status,
      if (paymentStatus != null) 'paymentStatus': paymentStatus,
      if (conversationId != null) 'conversationId': conversationId,
      if (workflowId != null) 'workflowId': workflowId,
      'createdAt': createdAt,
      if (updatedAt != null) 'updatedAt': updatedAt,
    };
  }

  EventModel copyWith({
    String? eventId,
    String? customerId,
    String? eventTypeId,
    String? title,
    Timestamp? eventDate,
    int? guestCount,
    double? budget,
    String? locationId,
    String? venueId,
    Map<String, dynamic>? requirements,
    String? status,
    String? paymentStatus,
    String? conversationId,
    String? workflowId,
    Timestamp? createdAt,
    Timestamp? updatedAt,
  }) {
    return EventModel(
      eventId: eventId ?? this.eventId,
      customerId: customerId ?? this.customerId,
      eventTypeId: eventTypeId ?? this.eventTypeId,
      title: title ?? this.title,
      eventDate: eventDate ?? this.eventDate,
      guestCount: guestCount ?? this.guestCount,
      budget: budget ?? this.budget,
      locationId: locationId ?? this.locationId,
      venueId: venueId ?? this.venueId,
      requirements: requirements ?? this.requirements,
      status: status ?? this.status,
      paymentStatus: paymentStatus ?? this.paymentStatus,
      conversationId: conversationId ?? this.conversationId,
      workflowId: workflowId ?? this.workflowId,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
