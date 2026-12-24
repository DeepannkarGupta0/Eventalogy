import 'dart:convert';

import 'package:image_picker/image_picker.dart';

class PickedSpacePhoto {
  final String name;
  final String dataUrl;

  const PickedSpacePhoto({required this.name, required this.dataUrl});
}

/// Picks up to 5 room photos from the device gallery (works on Android, iOS
/// and web through image_picker). Images are resized/compressed before being
/// encoded as data URLs so draft requests stay small.
Future<List<PickedSpacePhoto>> pickSpacePhotos({int limit = 5}) async {
  try {
    final picker = ImagePicker();
    final files = await picker.pickMultiImage(
      imageQuality: 60,
      maxWidth: 1280,
    );
    if (files.isEmpty) return const [];
    final results = <PickedSpacePhoto>[];
    for (final file in files.take(limit.clamp(1, 5))) {
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty) continue;
      final mime = _mimeFromName(file.name);
      results.add(
        PickedSpacePhoto(
          name: file.name,
          dataUrl: 'data:$mime;base64,${base64Encode(bytes)}',
        ),
      );
    }
    return results;
  } catch (_) {
    return const [];
  }
}

String _mimeFromName(String name) {
  final lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}
