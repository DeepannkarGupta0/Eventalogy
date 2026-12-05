// ignore: avoid_web_libraries_in_flutter
import 'dart:async';
// ignore: avoid_web_libraries_in_flutter
import 'dart:html' as html;

class PickedSpacePhoto {
  final String name;
  final String dataUrl;

  const PickedSpacePhoto({required this.name, required this.dataUrl});
}

Future<List<PickedSpacePhoto>> pickSpacePhotos() async {
  final completer = Completer<List<PickedSpacePhoto>>();
  final input = html.FileUploadInputElement()
    ..accept = 'image/*'
    ..multiple = true;

  input.onChange.listen((_) async {
    final files = input.files;
    if (files == null || files.isEmpty) {
      if (!completer.isCompleted) completer.complete(const []);
      return;
    }

    final results = <PickedSpacePhoto>[];
    for (final file in files.take(5)) {
      final reader = html.FileReader();
      final readCompleter = Completer<String?>();
      reader.onLoadEnd.listen((_) {
        readCompleter.complete(reader.result as String?);
      });
      reader.onError.listen((_) => readCompleter.complete(null));
      reader.readAsDataUrl(file);
      final dataUrl = await readCompleter.future;
      if (dataUrl != null && dataUrl.isNotEmpty) {
        results.add(PickedSpacePhoto(name: file.name, dataUrl: dataUrl));
      }
    }
    if (!completer.isCompleted) completer.complete(results);
  });

  input.click();
  return completer.future;
}
