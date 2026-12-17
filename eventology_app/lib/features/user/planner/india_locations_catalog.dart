import '../../../models/event_type_model.dart';
import '../../../models/location_model.dart';

const String kOtherCustomEventOption = 'Other / Custom Event';
const String kOtherCustomCityOption = 'Other / Custom City';
const String kOtherCustomCountryOption = 'Other / International';
const String kOtherCustomVenueStyleOption = 'Other / Custom Style';

const List<String> kDefaultEventTypes = [
  'Wedding',
  'Corporate Summit',
  'Product Launch',
  'Conference & Expo',
  'Concert & Festival',
  'Reception Gala',
  'Executive Offsite',
  'Birthday & Private Celebration',
  'Alumni Gala',
  'Hackathon',
];

const List<String> kDefaultVenueStyles = [
  'Heritage Palace / Ballroom',
  'Open Luxury Lawn',
  'Convention Arena / Expo Hall',
  'Boutique Hotel / Rooftop',
  'Beachfront / Destination Resort',
  'Industrial Warehouse / Studio',
];

const List<String> kDefaultBudgetPresets = [
  '₹10 Lakhs',
  '₹25 Lakhs',
  '₹50 Lakhs',
  '₹1 Crore+',
  'Flexible / Request Quote',
];

/// Curated Indian States & Union Territories -> major event cities.
/// Dynamically merged with Firestore `locations` at runtime.
const Map<String, List<String>> kIndiaStateCitiesCatalog = {
  'Andhra Pradesh': ['Tirupati', 'Vijayawada', 'Visakhapatnam'],
  'Assam': ['Dibrugarh', 'Guwahati', 'Kaziranga'],
  'Bihar': ['Gaya', 'Muzaffarpur', 'Patna'],
  'Chandigarh': ['Chandigarh'],
  'Chhattisgarh': ['Bhilai', 'Bilaspur', 'Korba', 'Naya Raipur', 'Raipur'],
  'Delhi': ['Aerocity', 'Dwarka', 'New Delhi', 'South Delhi'],
  'Goa': ['Calangute', 'North Goa', 'Panaji', 'South Goa'],
  'Gujarat': ['Ahmedabad', 'Gandhinagar', 'Rajkot', 'Surat', 'Vadodara'],
  'Haryana': ['Faridabad', 'Gurugram', 'Manesar', 'Panchkula'],
  'Himachal Pradesh': ['Dharamshala', 'Manali', 'Shimla'],
  'Jammu & Kashmir': ['Gulmarg', 'Jammu', 'Srinagar'],
  'Jharkhand': ['Dhanbad', 'Jamshedpur', 'Ranchi'],
  'Karnataka': ['Bengaluru', 'Coorg', 'Mangaluru', 'Mysuru'],
  'Kerala': ['Kochi', 'Kozhikode', 'Kumarakom', 'Munnar', 'Thiruvananthapuram'],
  'Madhya Pradesh': ['Bhopal', 'Gwalior', 'Indore', 'Jabalpur', 'Ujjain'],
  'Maharashtra': ['Alibaug', 'Lonavala', 'Mumbai', 'Nagpur', 'Nashik', 'Pune'],
  'Meghalaya': ['Shillong'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Puri'],
  'Puducherry': ['Auroville', 'Puducherry'],
  'Punjab': ['Amritsar', 'Jalandhar', 'Ludhiana', 'Mohali'],
  'Rajasthan': ['Jaipur', 'Jaisalmer', 'Jodhpur', 'Pushkar', 'Udaipur'],
  'Sikkim': ['Gangtok'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Mahabalipuram'],
  'Telangana': ['Hyderabad', 'Secunderabad', 'Warangal'],
  'Tripura': ['Agartala'],
  'Uttar Pradesh': [
    'Agra',
    'Greater Noida',
    'Kanpur',
    'Lucknow',
    'Noida',
    'Varanasi',
  ],
  'Uttarakhand': ['Dehradun', 'Mussoorie', 'Nainital', 'Rishikesh'],
  'West Bengal': ['Darjeeling', 'Kolkata', 'Siliguri'],
};

/// Merges curated default event types with active Firestore event types,
/// deduplicating case-insensitively and always appending [kOtherCustomEventOption].
List<String> mergeEventTypes(List<EventTypeModel> firestoreEventTypes) {
  final seenLower = <String>{};
  final merged = <String>[];

  for (final item in kDefaultEventTypes) {
    final trimmed = item.trim();
    if (trimmed.isNotEmpty && seenLower.add(trimmed.toLowerCase())) {
      merged.add(trimmed);
    }
  }

  for (final model in firestoreEventTypes) {
    final trimmed = model.name.trim();
    if (trimmed.isNotEmpty &&
        trimmed.toLowerCase() != kOtherCustomEventOption.toLowerCase() &&
        seenLower.add(trimmed.toLowerCase())) {
      merged.add(trimmed);
    }
  }

  merged.add(kOtherCustomEventOption);
  return merged;
}

/// Builds a Country -> State -> Sorted Cities catalog by merging
/// [kIndiaStateCitiesCatalog] with live Firestore [LocationModel] entries.
Map<String, Map<String, List<String>>> buildLocationCatalog(
  List<LocationModel> firestoreLocations,
) {
  final raw = <String, Map<String, Map<String, String>>>{
    'India': {
      for (final entry in kIndiaStateCitiesCatalog.entries)
        entry.key: {
          for (final city in entry.value) city.toLowerCase(): city,
        },
    },
  };

  for (final loc in firestoreLocations) {
    final country =
        loc.country.trim().isNotEmpty ? loc.country.trim() : 'India';
    final state = loc.state.trim();
    final city = loc.city.trim();
    if (state.isEmpty || city.isEmpty) continue;

    final countryKey = _findIgnoreCaseKey(raw.keys, country) ?? country;
    final statesMap = raw.putIfAbsent(countryKey, () => {});
    final stateKey = _findIgnoreCaseKey(statesMap.keys, state) ?? state;
    final citiesMap = statesMap.putIfAbsent(stateKey, () => {});
    citiesMap.putIfAbsent(city.toLowerCase(), () => city);
  }

  final sorted = <String, Map<String, List<String>>>{};
  final countryKeys = raw.keys.toList()
    ..sort((a, b) {
      if (a == 'India') return -1;
      if (b == 'India') return 1;
      return a.compareTo(b);
    });

  for (final country in countryKeys) {
    final stateEntries = raw[country]!;
    final stateKeys = stateEntries.keys.toList()..sort();
    sorted[country] = {
      for (final state in stateKeys)
        state: (stateEntries[state]!.values.toList()..sort()),
    };
  }

  return sorted;
}

String? _findIgnoreCaseKey(Iterable<String> keys, String target) {
  final lower = target.toLowerCase();
  for (final k in keys) {
    if (k.toLowerCase() == lower) return k;
  }
  return null;
}
