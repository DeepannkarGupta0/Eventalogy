import 'package:cloud_firestore/cloud_firestore.dart';
import '../../core/database/collections.dart';
import '../../core/firebase/firestore_config.dart';
import '../../models/events_model.dart';

class EventsRepository {
  static final FirebaseFirestore _db = FirestoreConfig.instance;

  static CollectionReference<Map<String, dynamic>> get _col =>
      _db.collection(Collections.events);

  static Future<String> create(EventModel item) async {
    final ref = _col.doc() ;
    final data = item.toFirestore();
    data['eventId'] = ref.id;
    if (data.containsKey('createdAt')) data['createdAt'] = FieldValue.serverTimestamp();
    await ref.set(data);
    return ref.id;
  }

  static Future<EventModel?> get(String id) async {
    final doc = await _col.doc(id).get();
    if (!doc.exists) return null;
    return EventModel.fromFirestore(doc);
  }

  static Stream<List<EventModel>> stream({int limit = 100}) {
    return _col
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => EventModel.fromFirestore(d)).toList());
  }

  static Future<void> update(EventModel item) async {
    final updates = item.toFirestore();
    updates.remove('createdAt');
    if (updates.containsKey('updatedAt')) updates['updatedAt'] = FieldValue.serverTimestamp();
    await _col.doc(item.eventId).update(updates);
  }

  static Future<void> delete(String id) async {
    await _col.doc(id).delete();
  }

  static Future<EventModel?> getEvent(String id) => get(id);

  static Future<void> updateConversationId(String eventId, String conversationId) async {
    await _col.doc(eventId).update({
      'conversationId': conversationId,
      'workflowId': conversationId,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Stream<List<EventModel>> streamUserEvents(String userId, {int limit = 100}) {
    if (userId.trim().isEmpty) return Stream.value([]);
    return _col
        .where(
          Filter.or(
            Filter('userId', isEqualTo: userId),
            Filter('customerId', isEqualTo: userId),
          ),
        )
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => EventModel.fromFirestore(d)).toList());
  }
}
