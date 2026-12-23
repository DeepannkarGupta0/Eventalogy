class PickedCsvFile {
  final String name;
  final String content;

  const PickedCsvFile({required this.name, required this.content});
}

/// Non-web platforms return null; the paste box remains available.
Future<PickedCsvFile?> pickCsvFile() async => null;
