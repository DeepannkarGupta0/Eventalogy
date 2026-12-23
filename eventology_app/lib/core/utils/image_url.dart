import '../config/api_config.dart';

/// Rewrites remote image URLs through the backend CORS-safe proxy when needed.
/// Many listing photo hosts do not send browser CORS headers, which blocks
/// Flutter Web's network image loader.
String appImageUrl(String url) {
  final trimmed = url.trim();
  if (trimmed.isEmpty) return trimmed;
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:'))
    return trimmed;
  final uri = Uri.tryParse(trimmed);
  if (uri == null || (uri.scheme != 'http' && uri.scheme != 'https')) {
    return trimmed;
  }
  if (trimmed.startsWith('${ApiConfig.baseUrl}/api/public/image')) {
    return trimmed;
  }
  final baseUri = Uri.tryParse(ApiConfig.baseUrl);
  if (baseUri != null &&
      baseUri.host.isNotEmpty &&
      uri.host == baseUri.host &&
      uri.port == baseUri.port) {
    return trimmed;
  }
  return '${ApiConfig.baseUrl}/api/public/image?url=${Uri.encodeQueryComponent(trimmed)}';
}
