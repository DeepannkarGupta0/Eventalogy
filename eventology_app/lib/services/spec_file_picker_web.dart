// ignore_for_file: avoid_web_libraries_in_flutter, deprecated_member_use
import 'dart:async';
import 'dart:html' as html;

class PickedSpecFile {
  final String name;
  final String mimeType;
  final String dataBase64;
  final bool tooLarge;

  const PickedSpecFile({
    required this.name,
    required this.mimeType,
    required this.dataBase64,
    this.tooLarge = false,
  });
}

Future<PickedSpecFile?> pickSpecFile() async {
  final completer = Completer<PickedSpecFile?>();
  final input = html.FileUploadInputElement()
    ..accept =
        '.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp';
  input.onChange.listen((_) async {
    final files = input.files;
    if (files == null || files.isEmpty) {
      if (!completer.isCompleted) completer.complete(null);
      return;
    }
    final file = files.first;
    if (file.size > 5 * 1024 * 1024) {
      if (!completer.isCompleted) {
        completer.complete(
          PickedSpecFile(
            name: file.name,
            mimeType: file.type,
            dataBase64: '',
            tooLarge: true,
          ),
        );
      }
      return;
    }
    final reader = html.FileReader();
    reader.onLoadEnd.listen((_) {
      final dataUrl = (reader.result as String?) ?? '';
      final comma = dataUrl.indexOf(',');
      if (!completer.isCompleted) {
        completer.complete(
          PickedSpecFile(
            name: file.name,
            mimeType: file.type,
            dataBase64: comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl,
          ),
        );
      }
    });
    reader.onError.listen((_) {
      if (!completer.isCompleted) completer.complete(null);
    });
    reader.readAsDataUrl(file);
  });
  input.click();
  return completer.future;
}
