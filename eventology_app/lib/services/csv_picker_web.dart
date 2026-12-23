// ignore_for_file: avoid_web_libraries_in_flutter, deprecated_member_use
import 'dart:async';
import 'dart:html' as html;

class PickedCsvFile {
  final String name;
  final String content;

  const PickedCsvFile({required this.name, required this.content});
}

Future<PickedCsvFile?> pickCsvFile() async {
  final completer = Completer<PickedCsvFile?>();
  final input = html.FileUploadInputElement()
    ..accept = '.csv,text/csv,text/plain';
  input.onChange.listen((_) async {
    final files = input.files;
    if (files == null || files.isEmpty) {
      if (!completer.isCompleted) completer.complete(null);
      return;
    }
    final file = files.first;
    final reader = html.FileReader();
    reader.onLoadEnd.listen((_) {
      if (!completer.isCompleted) {
        completer.complete(
          PickedCsvFile(
            name: file.name,
            content: (reader.result as String?) ?? '',
          ),
        );
      }
    });
    reader.onError.listen((_) {
      if (!completer.isCompleted) completer.complete(null);
    });
    reader.readAsText(file);
  });
  input.click();
  return completer.future;
}
