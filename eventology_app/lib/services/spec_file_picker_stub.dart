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

/// Non-web platforms use pasted text entry.
Future<PickedSpecFile?> pickSpecFile() async => null;
