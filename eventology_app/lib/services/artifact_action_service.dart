import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/production_artifact_model.dart';
import '../models/spatial_floorplan_model.dart';
import 'web_download_stub.dart'
    if (dart.library.js_interop) 'web_download_web.dart';

/// Shared helper to launch backend artifact URLs, trigger Draw.io / PDF / DXF
/// exports, and gracefully fall back to authenticated byte downloads or clipboard copy.
class ArtifactActionService {
  static String resolveUrl(String rawUrl) {
    final trimmed = rawUrl.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    if (trimmed.startsWith('/')) {
      return '${ApiConfig.baseUrl}$trimmed';
    }
    return '${ApiConfig.baseUrl}/$trimmed';
  }

  static Future<String?> _getAuthToken() async {
    try {
      return await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {
      return null;
    }
  }

  static Future<void> openOrDownloadUrl(
    BuildContext context,
    String rawUrl, {
    String? fallbackFileName,
    String? fallbackMimeType,
    String label = 'Artifact',
  }) async {
    final resolved = resolveUrl(rawUrl);

    // Protected backend download routes require an Authorization bearer header.
    final isBackendDownload = resolved.contains('/api/artifacts/download/');
    if (isBackendDownload) {
      try {
        final token = await _getAuthToken();
        final resp = await http.get(
          Uri.parse(resolved),
          headers: {
            if (token != null) 'Authorization': 'Bearer $token',
          },
        );
        if (resp.statusCode >= 200 && resp.statusCode < 300) {
          final fileName = _extractFileName(
                resp.headers['content-disposition'],
                fallbackFileName ?? 'artifact.pdf',
              );
          final mimeType =
              resp.headers['content-type'] ?? fallbackMimeType ?? 'application/octet-stream';
          if (downloadBytesInBrowser(resp.bodyBytes, fileName, mimeType)) {
            if (!context.mounted) return;
            _showSnack(context, '$label downloaded ($fileName).');
            return;
          }
        }
      } catch (_) {
        // Fall through to browser open / clipboard fallback.
      }
    }

    if (openUrlInBrowser(resolved)) {
      if (!context.mounted) return;
      _showSnack(context, 'Opened $label in browser.');
      return;
    }

    await Clipboard.setData(ClipboardData(text: resolved));
    if (context.mounted) {
      _showSnack(context, '$label URL copied to clipboard: $resolved');
    }
  }

  static Future<void> downloadTextOrBytes(
    BuildContext context, {
    required Uint8List bytes,
    required String fileName,
    required String mimeType,
    String? clipboardFallbackText,
    String label = 'File',
  }) async {
    if (downloadBytesInBrowser(bytes, fileName, mimeType)) {
      _showSnack(context, '$label downloaded ($fileName).');
      return;
    }
    if (clipboardFallbackText != null && clipboardFallbackText.isNotEmpty) {
      await Clipboard.setData(ClipboardData(text: clipboardFallbackText));
      if (context.mounted) {
        _showSnack(context, '$label content copied to clipboard ($fileName).');
      }
      return;
    }
    _showSnack(context, '$label ready ($fileName).');
  }

  static Future<void> exportPdf(
    BuildContext context, {
    required String workflowId,
    ProductionArtifact? artifact,
    String? fallbackTitle,
    String? fallbackSummary,
    String? fallbackContent,
  }) async {
    final existingUrl = artifact?.contentUrl;
    if (existingUrl != null &&
        existingUrl.isNotEmpty &&
        (artifact!.format == 'pdf' ||
            existingUrl.toLowerCase().contains('.pdf') ||
            artifact.metadata['pdfSha256'] != null)) {
      await openOrDownloadUrl(
        context,
        existingUrl,
        fallbackFileName: '${artifact.artifactId}.pdf',
        fallbackMimeType: 'application/pdf',
        label: '${artifact.title} PDF',
      );
      return;
    }

    final wf = workflowId.isNotEmpty ? workflowId : 'wf-preview';
    final payloadArtifact = artifact ??
        ProductionArtifact(
          artifactId: 'artifact-$wf-brief-v1',
          type: 'generic_document',
          title: fallbackTitle ?? 'Eventology Production Specification',
          summary: fallbackSummary ?? 'Eventology technical specification PDF.',
          format: 'markdown',
          mimeType: 'text/markdown',
          content: fallbackContent ??
              '# ${fallbackTitle ?? 'Eventology Production Specification'}\n\n${fallbackSummary ?? ''}',
          status: 'draft',
          requiresReview: true,
          createdAt: DateTime.now().toIso8601String(),
          updatedAt: DateTime.now().toIso8601String(),
        );

    try {
      final token = await _getAuthToken();
      final uri = Uri.parse('${ApiConfig.baseUrl}/api/artifacts/$wf/generate-pdf');
      final resp = await http.post(
        uri,
        headers: {
          'Content-Type': 'application/json',
          if (token != null) 'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'artifactId': payloadArtifact.artifactId,
          'artifactData': payloadArtifact.toJson(),
        }),
      );

      if (resp.statusCode >= 200 && resp.statusCode < 300) {
        final decoded = jsonDecode(resp.body);
        if (decoded is Map && decoded['downloadUrl'] != null) {
          final downloadUrl = decoded['downloadUrl'].toString();
          if (context.mounted) {
            await openOrDownloadUrl(
              context,
              downloadUrl,
              fallbackFileName: '${payloadArtifact.artifactId}.pdf',
              fallbackMimeType: 'application/pdf',
              label: '${payloadArtifact.title} PDF',
            );
          }
          return;
        }
      }

      if (context.mounted) {
        _showSnack(
          context,
          'PDF export failed (HTTP ${resp.statusCode}).',
          isError: true,
        );
      }
    } catch (e) {
      if (context.mounted) {
        _showSnack(
          context,
          'Could not reach PDF service: $e',
          isError: true,
        );
      }
    }
  }

  static Future<void> exportDxf(
    BuildContext context, {
    ProductionArtifact? cadArtifact,
    TechnicalFloorplanModel? floorplan,
  }) async {
    final url = cadArtifact?.contentUrl;
    if (url != null && url.isNotEmpty) {
      await openOrDownloadUrl(
        context,
        url,
        fallbackFileName: '${cadArtifact!.artifactId}.dxf',
        fallbackMimeType: 'application/dxf',
        label: 'AutoCAD DXF',
      );
      return;
    }

    if (cadArtifact != null && cadArtifact.content.trim().isNotEmpty) {
      final fileName =
          '${cadArtifact.artifactId.isNotEmpty ? cadArtifact.artifactId : 'floorplan'}.dxf';
      await downloadTextOrBytes(
        context,
        bytes: Uint8List.fromList(utf8.encode(cadArtifact.content)),
        fileName: fileName,
        mimeType: 'application/dxf',
        clipboardFallbackText: cadArtifact.content,
        label: 'AutoCAD DXF',
      );
      return;
    }

    if (floorplan != null) {
      final dxfText = _buildBasicR12Dxf(floorplan);
      await downloadTextOrBytes(
        context,
        bytes: Uint8List.fromList(utf8.encode(dxfText)),
        fileName: '${floorplan.workflowId}-floorplan.dxf',
        mimeType: 'application/dxf',
        clipboardFallbackText: dxfText,
        label: 'AutoCAD DXF',
      );
      return;
    }

    _showSnack(context, 'No DXF CAD artifact available for this event yet.');
  }

  static Future<void> openInDrawio(
    BuildContext context, {
    required TechnicalFloorplanModel floorplan,
    ProductionArtifact? artifact,
  }) async {
    // 1. Check for pre-computed Draw.io URL in artifact metadata or JSON content.
    final metaUrl = artifact?.metadata['drawioUrl']?.toString();
    if (metaUrl != null && metaUrl.isNotEmpty) {
      await openOrDownloadUrl(context, metaUrl, label: 'Draw.io Floorplan');
      return;
    }

    if (artifact != null && artifact.content.trim().startsWith('{')) {
      try {
        final decoded = jsonDecode(artifact.content);
        if (decoded is Map && decoded['drawioUrl'] is String) {
          final u = decoded['drawioUrl'] as String;
          if (u.isNotEmpty) {
            if (context.mounted) {
              await openOrDownloadUrl(context, u, label: 'Draw.io Floorplan');
            }
            return;
          }
        }
      } catch (_) {}
    }

    // 2. Call backend Draw.io serializer endpoint.
    try {
      final token = await _getAuthToken();
      final uri = Uri.parse('${ApiConfig.baseUrl}/api/artifacts/drawio/serialize');
      final resp = await http.post(
        uri,
        headers: {
          'Content-Type': 'application/json',
          if (token != null) 'Authorization': 'Bearer $token',
        },
        body: jsonEncode(floorplan.toSpatialLayoutJson()),
      );

      if (resp.statusCode >= 200 && resp.statusCode < 300) {
        final decoded = jsonDecode(resp.body);
        if (decoded is Map && decoded['embedUrl'] is String) {
          final embedUrl = decoded['embedUrl'] as String;
          if (context.mounted) {
            await openOrDownloadUrl(
              context,
              embedUrl,
              label: 'Draw.io Floorplan',
            );
          }
          return;
        }
      }

      if (context.mounted) {
        _showSnack(
          context,
          'Draw.io export failed (HTTP ${resp.statusCode}).',
          isError: true,
        );
      }
    } catch (e) {
      if (context.mounted) {
        _showSnack(
          context,
          'Could not reach Draw.io serializer: $e',
          isError: true,
        );
      }
    }
  }

  static Future<void> downloadArtifact(
    BuildContext context,
    ProductionArtifact artifact,
  ) async {
    if (artifact.contentUrl != null && artifact.contentUrl!.isNotEmpty) {
      await openOrDownloadUrl(
        context,
        artifact.contentUrl!,
        fallbackFileName: '${artifact.artifactId}.${_extForFormat(artifact.format)}',
        fallbackMimeType: artifact.mimeType,
        label: artifact.title,
      );
      return;
    }

    if (artifact.imageBase64 != null && artifact.imageBase64!.isNotEmpty) {
      final rawB64 = artifact.imageBase64!.contains(',')
          ? artifact.imageBase64!.split(',').last
          : artifact.imageBase64!;
      try {
        final bytes = base64Decode(rawB64);
        await downloadTextOrBytes(
          context,
          bytes: bytes,
          fileName: '${artifact.artifactId}.png',
          mimeType: 'image/png',
          clipboardFallbackText: artifact.imageBase64,
          label: artifact.title,
        );
        return;
      } catch (_) {}
    }

    if (artifact.content.isNotEmpty) {
      final ext = _extForFormat(artifact.format);
      if (!context.mounted) return;
      await downloadTextOrBytes(
        context,
        bytes: Uint8List.fromList(utf8.encode(artifact.content)),
        fileName: '${artifact.artifactId}.$ext',
        mimeType: artifact.mimeType,
        clipboardFallbackText: artifact.content,
        label: artifact.title,
      );
      return;
    }

    if (!context.mounted) return;
    _showSnack(context, 'No downloadable content available for this artifact.');
  }

  static String _extForFormat(String format) {
    switch (format.toLowerCase()) {
      case 'svg':
        return 'svg';
      case 'dxf':
        return 'dxf';
      case 'pdf':
        return 'pdf';
      case 'json':
        return 'json';
      case 'csv':
        return 'csv';
      default:
        return 'md';
    }
  }

  static String _extractFileName(String? disposition, String fallback) {
    if (disposition == null) return fallback;
    final match = RegExp(r'filename="?([^";]+)"?').firstMatch(disposition);
    return match?.group(1) ?? fallback;
  }

  static String _buildBasicR12Dxf(TechnicalFloorplanModel fp) {
    final buf = StringBuffer()
      ..writeln('0')
      ..writeln('SECTION')
      ..writeln('2')
      ..writeln('ENTITIES');

    void addRect(double x, double y, double w, double h, String layer) {
      final pts = [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];
      for (int i = 0; i < 4; i++) {
        final p1 = pts[i];
        final p2 = pts[(i + 1) % 4];
        buf
          ..writeln('0')
          ..writeln('LINE')
          ..writeln('8')
          ..writeln(layer)
          ..writeln('10')
          ..writeln(p1[0].toStringAsFixed(3))
          ..writeln('20')
          ..writeln(p1[1].toStringAsFixed(3))
          ..writeln('30')
          ..writeln('0.0')
          ..writeln('11')
          ..writeln(p2[0].toStringAsFixed(3))
          ..writeln('21')
          ..writeln(p2[1].toStringAsFixed(3))
          ..writeln('31')
          ..writeln('0.0');
      }
    }

    addRect(0, 0, fp.roomLengthM, fp.roomWidthM, 'A-WALL');
    if (fp.stage != null) {
      final s = fp.stage!.boundary;
      addRect(s.x, s.y, s.width, s.height, 'A-STAG');
    }
    if (fp.seatingBlock != null) {
      final sb = fp.seatingBlock!;
      addRect(sb.x, sb.y, sb.width, sb.height, 'A-SEAT');
    }
    for (final eq in fp.equipmentZones) {
      final b = eq.boundary;
      addRect(b.x, b.y, b.width, b.height, 'A-EQUIP');
    }
    for (final ex in fp.exits) {
      buf
        ..writeln('0')
        ..writeln('LINE')
        ..writeln('8')
        ..writeln('A-DOOR')
        ..writeln('10')
        ..writeln(ex.startPoint.x.toStringAsFixed(3))
        ..writeln('20')
        ..writeln(ex.startPoint.y.toStringAsFixed(3))
        ..writeln('30')
        ..writeln('0.0')
        ..writeln('11')
        ..writeln(ex.endPoint.x.toStringAsFixed(3))
        ..writeln('21')
        ..writeln(ex.endPoint.y.toStringAsFixed(3))
        ..writeln('31')
        ..writeln('0.0');
    }

    buf
      ..writeln('0')
      ..writeln('ENDSEC')
      ..writeln('0')
      ..writeln('EOF');
    return buf.toString();
  }

  static void _showSnack(
    BuildContext context,
    String message, {
    bool isError = false,
  }) {
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? const Color(0xFFB91C1C) : null,
      ),
    );
  }
}
