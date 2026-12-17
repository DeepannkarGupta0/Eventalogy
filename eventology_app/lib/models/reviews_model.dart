import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class ReviewModel {
  final String reviewId;
  final String eventId;
  final String customerId;
  final String vendorId;
  final String? venueId;
  final int rating;
  final String comment;
  final Timestamp createdAt;

  const ReviewModel({
    required this.reviewId,
    required this.eventId,
    required this.customerId,
    required this.vendorId,
    this.venueId,
    required this.rating,
    required this.comment,
    required this.createdAt,
  });

  factory ReviewModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return ReviewModel(
      reviewId: data['reviewId']?.toString() ?? doc.id,
      eventId: data['eventId']?.toString() ?? '',
      customerId: data['customerId']?.toString() ?? '',
      vendorId: data['vendorId']?.toString() ?? '',
      venueId: data['venueId']?.toString(),
      rating: (data['rating'] as num?)?.toInt() ?? 0,
      comment: data['comment']?.toString() ?? '',
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'reviewId': reviewId,
      'eventId': eventId,
      'customerId': customerId,
      'vendorId': vendorId,
      if (venueId != null) 'venueId': venueId,
      'rating': rating,
      'comment': comment,
      'createdAt': createdAt,
    };
  }

  ReviewModel copyWith({
    String? reviewId,
    String? eventId,
    String? customerId,
    String? vendorId,
    String? venueId,
    int? rating,
    String? comment,
    Timestamp? createdAt,
  }) {
    return ReviewModel(
      reviewId: reviewId ?? this.reviewId,
      eventId: eventId ?? this.eventId,
      customerId: customerId ?? this.customerId,
      vendorId: vendorId ?? this.vendorId,
      venueId: venueId ?? this.venueId,
      rating: rating ?? this.rating,
      comment: comment ?? this.comment,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}
