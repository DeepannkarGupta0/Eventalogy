import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class AgentTaskModel {
  final String taskId;
  final String agentType;
  final String eventId;
  final String taskType;
  final Map<String, dynamic> input;
  final Map<String, dynamic>? output;
  final String status;
  final bool requiresApproval;
  final String? approvedBy;
  final Timestamp createdAt;
  final Timestamp? completedAt;

  const AgentTaskModel({
    required this.taskId,
    required this.agentType,
    required this.eventId,
    required this.taskType,
    required this.input,
    this.output,
    required this.status,
    required this.requiresApproval,
    this.approvedBy,
    required this.createdAt,
    this.completedAt,
  });

  factory AgentTaskModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return AgentTaskModel(
      taskId: data['taskId']?.toString() ?? doc.id,
      agentType: data['agentType']?.toString() ?? '',
      eventId: data['eventId']?.toString() ?? '',
      taskType: data['taskType']?.toString() ?? '',
      input: FirestoreParsers.parseMapOrEmpty(data['input']),
      output: FirestoreParsers.parseMap(data['output']),
      status: data['status']?.toString() ?? '',
      requiresApproval: data['requiresApproval'] as bool? ?? false,
      approvedBy: data['approvedBy']?.toString(),
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
      completedAt: FirestoreParsers.parseTimestamp(data['completedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'taskId': taskId,
      'agentType': agentType,
      'eventId': eventId,
      'taskType': taskType,
      'input': input,
      if (output != null) 'output': output,
      'status': status,
      'requiresApproval': requiresApproval,
      if (approvedBy != null) 'approvedBy': approvedBy,
      'createdAt': createdAt,
      if (completedAt != null) 'completedAt': completedAt,
    };
  }

  AgentTaskModel copyWith({
    String? taskId,
    String? agentType,
    String? eventId,
    String? taskType,
    Map<String, dynamic>? input,
    Map<String, dynamic>? output,
    String? status,
    bool? requiresApproval,
    String? approvedBy,
    Timestamp? createdAt,
    Timestamp? completedAt,
  }) {
    return AgentTaskModel(
      taskId: taskId ?? this.taskId,
      agentType: agentType ?? this.agentType,
      eventId: eventId ?? this.eventId,
      taskType: taskType ?? this.taskType,
      input: input ?? this.input,
      output: output ?? this.output,
      status: status ?? this.status,
      requiresApproval: requiresApproval ?? this.requiresApproval,
      approvedBy: approvedBy ?? this.approvedBy,
      createdAt: createdAt ?? this.createdAt,
      completedAt: completedAt ?? this.completedAt,
    );
  }
}
