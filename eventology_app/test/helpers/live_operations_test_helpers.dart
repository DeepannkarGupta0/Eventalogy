import 'dart:async';

import 'package:eventology_app/features/user/operations/models/live_operations_models.dart';
import 'package:eventology_app/features/user/operations/services/live_operations_client_service.dart';

Map<String, dynamic> sampleLiveSessionJson(String eventId) {
  return {
    'sessionId': 'live-ros-$eventId',
    'eventId': eventId,
    'createdAtIso': '2026-12-23T10:00:00.000Z',
    'updatedAtIso': '2026-12-23T10:00:00.000Z',
    'isAllStopHeld': false,
    'currentCueIndex': 0,
    'currentCueNumber': 'CUE-01',
    'cues': [
      {
        'cueId': 'cue-01',
        'cueNumber': 'CUE-01',
        'act': 'doors_open',
        'title': 'Doors Open & Walk-in BGM',
        'scheduledTime': '18:00:00',
        'durationSeconds': 3600,
        'actionSummary': 'House doors open; ambient background music preset A',
        'audioCue': 'Walk-in Playlist A @ 65dB',
        'lightingCue': 'Preset 1: Warm Amber House Glow 40%',
        'videoCue': 'Static Sponsor Loop 4K',
        'operator': 'FOH Audio / Stage Manager',
        'executionStatus': 'STANDBY',
      },
      {
        'cueId': 'cue-02',
        'cueNumber': 'CUE-02',
        'act': 'act_1',
        'title': 'Opening Keynote',
        'scheduledTime': '19:00:00',
        'durationSeconds': 600,
        'actionSummary': 'Host takes the stage.',
        'audioCue': 'Mic 01 live',
        'lightingCue': 'Center podium spot',
        'videoCue': 'Opening title reel',
        'operator': 'Stage Manager',
        'executionStatus': 'PENDING',
      },
    ],
    'stations': {
      'foh_audio': {
        'stationId': 'foh_audio',
        'stationName': 'FOH Audio Mix',
        'department': 'audio',
        'operatorName': 'A1 Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'lighting_ld': {
        'stationId': 'lighting_ld',
        'stationName': 'Lighting Console',
        'department': 'lighting',
        'operatorName': 'Lead LD',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'video_director': {
        'stationId': 'video_director',
        'stationName': 'Video & LED Control',
        'department': 'video',
        'operatorName': 'V1 Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'stage_manager': {
        'stationId': 'stage_manager',
        'stationName': 'Stage Left Caller',
        'department': 'staging',
        'operatorName': 'Production Stage Manager',
        'status': 'STANDBY',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'rigging_lead': {
        'stationId': 'rigging_lead',
        'stationName': 'Rigging & Truss',
        'department': 'rigging',
        'operatorName': 'Head Rigger',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'catering_lead': {
        'stationId': 'catering_lead',
        'stationName': 'Banquet & Food',
        'department': 'catering',
        'operatorName': 'Catering Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
      'security_lead': {
        'stationId': 'security_lead',
        'stationName': 'Perimeter Safety',
        'department': 'security',
        'operatorName': 'Security Lead',
        'status': 'CHECKED_IN',
        'lastPingIso': '2026-12-23T10:00:00.000Z',
      },
    },
  };
}

LiveOperationsSession sampleLiveSession(String eventId) {
  return LiveOperationsSession.fromJson(sampleLiveSessionJson(eventId));
}

/// In-memory test double for [LiveOperationsClientService]. Tests inject this
/// instead of relying on a fake demo session in production code.
class FakeLiveOperationsClientService extends LiveOperationsClientService {
  LiveOperationsSession session;

  FakeLiveOperationsClientService(this.session);

  @override
  Future<LiveOperationsSession> fetchSession(String eventId) async => session;

  @override
  Stream<LiveOperationsSession> streamSession(String eventId) async* {
    yield session;
  }

  @override
  Future<LiveOperationsSession> triggerCue(
    String eventId,
    String cueNumber,
    String action,
  ) async => session;

  @override
  Future<LiveOperationsSession> updateStationTelemetry(
    String eventId,
    String stationId,
    String status, {
    String? operatorName,
    String? activeIssue,
  }) async {
    final json = sampleLiveSessionJson(eventId);
    final stations = json['stations'] as Map<String, dynamic>;
    final station = stations[stationId];
    if (station is Map<String, dynamic>) {
      station['status'] = status;
      if (operatorName != null) station['operatorName'] = operatorName;
      if (activeIssue != null) station['activeIssue'] = activeIssue;
    }
    session = LiveOperationsSession.fromJson(json);
    return session;
  }

  @override
  Future<LiveOperationsSession> triggerSafetyHold(
    String eventId,
    String reason,
  ) async => session;

  @override
  Future<LiveOperationsSession> releaseSafetyHold(String eventId) async =>
      session;

  @override
  Future<Map<String, dynamic>> fetchCurfewAnalysis(
    String eventId, {
    String curfewTime = '23:00:00',
  }) async {
    return {
      'isCurfewAtRisk': true,
      'curfewTime': curfewTime,
      'originalProjectedFinishTime': '23:25:00',
      'compressedProjectedFinishTime': '22:55:00',
      'reasoningSummary': 'Compressed two cue buffers by 15 minutes each.',
      'compressionPlan': [
        {
          'cueNumber': 'CUE-01',
          'title': 'Doors Open & Walk-in BGM',
          'reductionSeconds': 900,
        },
      ],
    };
  }

  @override
  Future<LiveOperationsSession> applyCurfewCompression(
    String eventId, {
    String curfewTime = '23:00:00',
  }) async => session;

  @override
  Future<String> exportCallSheetCsv(String eventId) async =>
      'cueNumber,title\nCUE-01,Doors Open & Walk-in BGM\n';

  @override
  Future<Map<String, dynamic>> exportCallSheetPdf(
    String eventId, {
    String venueName = 'Main Stage Ballroom',
  }) async {
    return {
      'pdfBase64': 'JVBERi0xLjQKJcfsj6IKNSAwIG9iago=',
      'sha256Hash': 'test-sha256-hash',
    };
  }
}
