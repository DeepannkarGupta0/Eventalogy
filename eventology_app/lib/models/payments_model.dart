import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class PaymentModel {
  final String paymentId;
  final String eventId;
  final String bookingId;
  final String customerId;
  final double amount;
  final String currency;
  final String paymentMethod;
  final String transactionId;
  final String status;
  final Timestamp? paidAt;
  final Timestamp createdAt;

  const PaymentModel({
    required this.paymentId,
    required this.eventId,
    required this.bookingId,
    required this.customerId,
    required this.amount,
    required this.currency,
    required this.paymentMethod,
    required this.transactionId,
    required this.status,
    this.paidAt,
    required this.createdAt,
  });

  factory PaymentModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return PaymentModel(
      paymentId: data['paymentId']?.toString() ?? doc.id,
      eventId: data['eventId']?.toString() ?? '',
      bookingId: data['bookingId']?.toString() ?? '',
      customerId: (data['customerId'] ?? data['userId'])?.toString() ?? '',
      amount: (data['amount'] as num?)?.toDouble() ??
          (((data['amountPaise'] as num?)?.toDouble() ?? 0.0) / 100.0),
      currency: data['currency']?.toString() ?? 'INR',
      paymentMethod: data['paymentMethod']?.toString() ?? '',
      transactionId: data['transactionId']?.toString() ?? '',
      status: data['status']?.toString() ?? '',
      paidAt: FirestoreParsers.parseTimestamp(data['paidAt']),
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'paymentId': paymentId,
      'eventId': eventId,
      'bookingId': bookingId,
      'customerId': customerId,
      'amount': amount,
      'currency': currency,
      'paymentMethod': paymentMethod,
      'transactionId': transactionId,
      'status': status,
      if (paidAt != null) 'paidAt': paidAt,
      'createdAt': createdAt,
    };
  }

  PaymentModel copyWith({
    String? paymentId,
    String? eventId,
    String? bookingId,
    String? customerId,
    double? amount,
    String? currency,
    String? paymentMethod,
    String? transactionId,
    String? status,
    Timestamp? paidAt,
    Timestamp? createdAt,
  }) {
    return PaymentModel(
      paymentId: paymentId ?? this.paymentId,
      eventId: eventId ?? this.eventId,
      bookingId: bookingId ?? this.bookingId,
      customerId: customerId ?? this.customerId,
      amount: amount ?? this.amount,
      currency: currency ?? this.currency,
      paymentMethod: paymentMethod ?? this.paymentMethod,
      transactionId: transactionId ?? this.transactionId,
      status: status ?? this.status,
      paidAt: paidAt ?? this.paidAt,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}
