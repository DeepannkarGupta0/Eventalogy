import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/vendor_model.dart';
import '../models/venue_model.dart';

class PublicCatalogResult {
  final List<VenueModel> venues;
  final List<VendorModel> vendors;
  const PublicCatalogResult({required this.venues, required this.vendors});
}

class PublicCatalogService {
  static const Duration _timeout = Duration(seconds: 45);
  static final Map<String, _CacheEntry> _cache = {};

  static Future<PublicCatalogResult> fetchCatalog({
    String tab = 'all',
    int limit = 24,
    String q = '',
    String? categoryId,
    bool force = false,
    http.Client? client,
  }) async {
    final key = '$tab|$limit|$q|${categoryId ?? ''}';
    final cached = _cache[key];
    if (!force && cached != null && cached.expiresAt.isAfter(DateTime.now())) {
      return cached.result;
    }

    final params = <String, String>{
      'tab': tab,
      'limit': '$limit',
      if (q.trim().isNotEmpty) 'q': q.trim(),
      if (categoryId != null && categoryId.isNotEmpty) 'categoryId': categoryId,
    };
    final uri = Uri.parse('${ApiConfig.baseUrl}/api/public/catalog')
        .replace(queryParameters: params);

    final httpClient = client ?? http.Client();
    try {
      final response = await httpClient.get(uri).timeout(_timeout);
      if (response.statusCode != 200) {
        throw Exception('catalog_unavailable');
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! Map<String, dynamic>) {
        throw Exception('catalog_unavailable');
      }
      final venues = (decoded['venues'] as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(venueFromPublic)
          .toList();
      final vendors = (decoded['vendors'] as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(vendorFromPublic)
          .toList();
      final result = PublicCatalogResult(venues: venues, vendors: vendors);
      _cache[key] = _CacheEntry(
        result,
        DateTime.now().add(const Duration(seconds: 30)),
      );
      return result;
    } on TimeoutException {
      throw Exception('catalog_timeout');
    } catch (_) {
      rethrow;
    } finally {
      if (client == null) httpClient.close();
    }
  }

  static Future<({String type, VenueModel? venue, VendorModel? vendor})?>
  fetchListing(String id, {http.Client? client}) async {
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}/api/public/catalog/${Uri.encodeComponent(id)}',
    );
    final httpClient = client ?? http.Client();
    try {
      final response = await httpClient.get(uri).timeout(_timeout);
      if (response.statusCode == 404) return null;
      if (response.statusCode != 200) {
        throw Exception('listing_unavailable');
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! Map<String, dynamic>) return null;
      final type = decoded['type']?.toString() ?? '';
      if (type == 'venue' && decoded['venue'] is Map) {
        return (
          type: 'venue',
          venue: venueFromPublic(
            Map<String, dynamic>.from(decoded['venue'] as Map),
          ),
          vendor: null,
        );
      }
      if (type == 'vendor' && decoded['vendor'] is Map) {
        return (
          type: 'vendor',
          venue: null,
          vendor: vendorFromPublic(
            Map<String, dynamic>.from(decoded['vendor'] as Map),
          ),
        );
      }
      return null;
    } catch (_) {
      rethrow;
    } finally {
      if (client == null) httpClient.close();
    }
  }

  static VenueModel venueFromPublic(Map<String, dynamic> json) {
    final image = json['image']?.toString().trim() ?? '';
    final amenities = (json['amenities'] as List? ?? const [])
        .map((e) => e.toString())
        .where((e) => e.isNotEmpty)
        .toList();
    return VenueModel(
      venueId: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      description: json['description']?.toString(),
      venueTypeId: json['spaceType']?.toString() ?? '',
      locationId: json['city']?.toString() ?? '',
      capacity: (json['capacityPax'] as num?)?.toInt() ?? 0,
      priceFrom: (json['priceFrom'] as num?)?.toDouble(),
      priceTo: (json['priceTo'] as num?)?.toDouble(),
      amenities: amenities,
      images: image.isEmpty ? const [] : [image],
      status: json['status']?.toString() ?? 'active',
      verified: json['verified'] == true,
      createdAt: Timestamp.now(),
    );
  }

  static VendorModel vendorFromPublic(Map<String, dynamic> json) {
    final image = json['image']?.toString().trim() ?? '';
    final category = json['category']?.toString().trim() ?? '';
    final city = json['city']?.toString().trim() ?? '';
    final ratingRaw = json['rating'];
    double? rating;
    if (ratingRaw is num) {
      rating = ratingRaw.toDouble();
    } else if (ratingRaw != null) {
      rating = double.tryParse(ratingRaw.toString());
    }
    return VendorModel(
      vendorId: json['id']?.toString() ?? '',
      userId: '',
      businessName: json['name']?.toString() ?? '',
      ownerName: '',
      categoryIds: category.isEmpty ? const [] : [category],
      locationId: city.isEmpty ? null : city,
      pricingModel: json['pricingModel']?.toString(),
      portfolioImages: image.isEmpty ? const [] : [image],
      rating: rating,
      verified: json['verified'] == true,
      status: json['status']?.toString() ?? 'active',
      createdAt: Timestamp.now(),
    );
  }
}

class _CacheEntry {
  final PublicCatalogResult result;
  final DateTime expiresAt;
  const _CacheEntry(this.result, this.expiresAt);
}
