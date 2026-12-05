import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../models/event_type_model.dart';
import '../../../models/location_model.dart';
import '../../../services/firestore/catalog_repository.dart';
import '../../../services/firestore/location_repository.dart';
import 'web_photo_picker_stub.dart'
    if (dart.library.html) 'web_photo_picker_web.dart';

class UserPlannerView extends StatefulWidget {
  const UserPlannerView({super.key});

  @override
  State<UserPlannerView> createState() => _UserPlannerViewState();
}

class _UserPlannerViewState extends State<UserPlannerView> {
  int _currentStep = 0;

  // Step 1: Event Type
  String _selectedEventType = 'Wedding';

  // Step 2: Location (Country -> State -> City/Area) & Venue vs. Custom Space
  String _selectedCountry = 'India';
  String _selectedState = '';
  String _selectedCity = 'Raipur';
  String _selectedArea = '';
  final TextEditingController _locationSearchCtrl = TextEditingController();
  String _locationSearchQuery = '';

  // 'eventalogy_venue' (Eventalogy handles CAD & design) vs 'custom' (user's own room/space)
  String _spaceMode = 'eventalogy_venue';
  String _selectedVenueStyle = 'Heritage Palace / Ballroom';
  String _customEnvironment = 'Indoor';
  final TextEditingController _customLengthCtrl = TextEditingController();
  final TextEditingController _customWidthCtrl = TextEditingController();
  final TextEditingController _customHeightCtrl = TextEditingController();
  final TextEditingController _customNotesCtrl = TextEditingController();
  final TextEditingController _customPhotoUrlCtrl = TextEditingController();
  final List<PickedSpacePhoto> _customPhotos = [];
  final List<String> _customPhotoUrls = [];

  // Step 3: Date & Guest Scale
  DateTime _selectedDate = DateTime.now().add(const Duration(days: 45));
  double _guestCount = 350;

  // Step 4: Budget Scope
  String _selectedBudgetLabel = '₹25 Lakhs';
  final TextEditingController _customBudgetCtrl = TextEditingController();

  // Step 5: Services & Vision
  final Map<String, bool> _selectedServices = {
    'Venue & Banquet': true,
    'Concert Audio & PA': true,
    'Intelligent Lighting & Truss': true,
    'Mandap / Stage Decor': true,
    'Royal Catering': true,
    'Photography & Film': true,
    'Power Generators & Backup': false,
    'Guest Hospitality & Logistics': false,
  };
  final TextEditingController _visionNotesCtrl = TextEditingController();

  static const Color _emerald = Color(0xFF10B981);

  final List<String> _stepTitles = const [
    'Event Type',
    'City & Style',
    'Date & Scale',
    'Budget Scope',
    'Services & Vision',
  ];

  final List<String> _fallbackEventTypes = const [
    'Wedding',
    'Corporate Summit',
    'Concert & Festival',
    'Reception Gala',
    'Exhibition & Trade Fair',
    'Birthday Celebration',
  ];

  final List<String> _fallbackCities = const [
    'Raipur',
    'Mumbai',
    'Delhi-NCR',
    'Bengaluru',
    'Jaipur',
    'Goa',
  ];

  final List<String> _venueStyles = const [
    'Heritage Palace / Ballroom',
    'Open Luxury Lawn',
    'Convention Arena / Expo Hall',
    'Beachfront / Destination Resort',
  ];

  final List<String> _budgetPresets = const [
    '₹10 Lakhs',
    '₹25 Lakhs',
    '₹50 Lakhs',
    '₹1 Crore+',
  ];

  @override
  void dispose() {
    _locationSearchCtrl.dispose();
    _customLengthCtrl.dispose();
    _customWidthCtrl.dispose();
    _customHeightCtrl.dispose();
    _customNotesCtrl.dispose();
    _customPhotoUrlCtrl.dispose();
    _customBudgetCtrl.dispose();
    _visionNotesCtrl.dispose();
    super.dispose();
  }

  String get _effectiveBudget =>
      _customBudgetCtrl.text.trim().isNotEmpty
          ? _customBudgetCtrl.text.trim()
          : _selectedBudgetLabel;

  String get _formattedLocation {
    final parts = <String>[
      if (_selectedArea.trim().isNotEmpty) _selectedArea.trim(),
      if (_selectedCity.trim().isNotEmpty) _selectedCity.trim(),
      if (_selectedState.trim().isNotEmpty) _selectedState.trim(),
      if (_selectedCountry.trim().isNotEmpty) _selectedCountry.trim(),
    ];
    return parts.isEmpty ? 'Raipur, India' : parts.join(', ');
  }

  void _launchAgentsWithPlan() {
    final chosenServices = _selectedServices.entries
        .where((e) => e.value)
        .map((e) => e.key)
        .toList();
    final formattedDate = DateFormat('yyyy-MM-dd').format(_selectedDate);
    final guests = _guestCount.round();
    final notes = _visionNotesCtrl.text.trim();

    final isCustom = _spaceMode == 'custom';
    final len = _customLengthCtrl.text.trim();
    final wid = _customWidthCtrl.text.trim();
    final hgt = _customHeightCtrl.text.trim();
    final customNotes = _customNotesCtrl.text.trim();
    final totalPhotos = _customPhotos.length + _customPhotoUrls.length;

    final promptBuffer = StringBuffer()
      ..writeln('Create a full production plan from my 5-step brief:')
      ..writeln('1. Event Type: $_selectedEventType')
      ..writeln('2. Location: $_formattedLocation');

    if (isCustom) {
      final dims = [
        if (len.isNotEmpty) 'Length ${len}ft',
        if (wid.isNotEmpty) 'Width ${wid}ft',
        if (hgt.isNotEmpty) 'Roof Height ${hgt}ft',
      ].join(' × ');
      promptBuffer.writeln(
        '   Space Mode: Custom / Own Space ($_customEnvironment'
        '${dims.isNotEmpty ? ', $dims' : ''}'
        '${totalPhotos > 0 ? ', $totalPhotos space photo(s) attached' : ''})',
      );
      if (_customPhotoUrls.isNotEmpty) {
        promptBuffer.writeln('   Space Photo URLs: ${_customPhotoUrls.join(", ")}');
      }
      if (customNotes.isNotEmpty) {
        promptBuffer.writeln('   Custom Space Notes: $customNotes');
      }
      promptBuffer.writeln('   Note: Please have the AI & CAD planning agents design a custom layout for this space.');
    } else {
      promptBuffer.writeln(
        '   Space Mode: Eventalogy Curated Venue ($_selectedVenueStyle) — Eventalogy handles CAD design & production specs.',
      );
    }

    promptBuffer
      ..writeln('3. Date & Guest Count: $formattedDate for $guests guests')
      ..writeln('4. Target Budget: $_effectiveBudget')
      ..writeln('5. Required Services: ${chosenServices.isEmpty ? "Full Production" : chosenServices.join(", ")}');
    if (notes.isNotEmpty) {
      promptBuffer.writeln('Additional Vision & Notes: $notes');
    }

    final initialRequirements = <String, dynamic>{
      'eventType': _selectedEventType,
      'location': _selectedCity,
      'fullLocation': _formattedLocation,
      'country': _selectedCountry,
      'state': _selectedState,
      'area': _selectedArea,
      'spaceMode': _spaceMode,
      if (isCustom)
        'customSpace': {
          'environment': _customEnvironment,
          'lengthFt': double.tryParse(len),
          'widthFt': double.tryParse(wid),
          'ceilingHeightFt': double.tryParse(hgt),
          'photoNames': _customPhotos.map((p) => p.name).toList(),
          'photoUrls': _customPhotoUrls,
          'notes': customNotes,
        },
      'dateStr': formattedDate,
      'guestCount': guests,
      'budgetStr': _effectiveBudget,
      'preferences': [
        isCustom ? 'Custom $_customEnvironment Space' : _selectedVenueStyle,
        ...chosenServices,
        if (notes.isNotEmpty) notes,
      ],
    };

    context.push('/ai-chat', extra: {
      'initialMessage': promptBuffer.toString().trim(),
      'initialRequirements': initialRequirements,
      'autoOpenWorkspace': true,
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
          0,
          isDesktop ? 28 : 54,
          0,
          isDesktop ? 48 : 120,
        ),
        child: ResponsiveWebContainer(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildHeader(context, isDesktop),
              const SizedBox(height: 24),
              _buildStepProgressBar(),
              const SizedBox(height: 20),
              _buildStepCard(),
              const SizedBox(height: 28),
              _buildCatalogTemplatesSection(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context, bool isDesktop) {
    return Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF151822), Color(0xFF0D0F16)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  '5-STEP AI PRODUCTION PLANNER',
                  style: TextStyle(
                    color: AppColors.primary,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.6,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Answer 5 Quick Questions → Activate All 14 Agents',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: isDesktop ? 26 : 20,
                    fontWeight: FontWeight.w900,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Once submitted, our Orchestrator runs Planning, Parallel Venue/Vendor/Service search, Availability, Budget, NBC Physics, and Logistics sequentially — and opens results alongside live Chat.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                    height: 1.45,
                  ),
                ),
              ],
            ),
          ),
          if (isDesktop) ...[
            const SizedBox(width: 16),
            OutlinedButton.icon(
              onPressed: () => context.push('/ai-chat', extra: {'autoOpenWorkspace': true}),
              icon: const Icon(Icons.forum_outlined, size: 16, color: AppColors.primary),
              label: const Text(
                'Open Chat Workspace',
                style: TextStyle(color: AppColors.primary, fontWeight: FontWeight.bold),
              ),
              style: OutlinedButton.styleFrom(
                side: BorderSide(color: AppColors.primary.withValues(alpha: 0.45)),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildStepProgressBar() {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: List.generate(_stepTitles.length, (i) {
        final isActive = i == _currentStep;
        final isCompleted = i < _currentStep;
        return GestureDetector(
          onTap: () => setState(() => _currentStep = i),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: isActive
                  ? AppColors.primary.withValues(alpha: 0.16)
                  : isCompleted
                      ? _emerald.withValues(alpha: 0.14)
                      : AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isActive
                    ? AppColors.primary
                    : isCompleted
                        ? _emerald.withValues(alpha: 0.5)
                        : AppColors.glassBorder,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  isCompleted ? Icons.check_circle : Icons.circle_outlined,
                  size: 14,
                  color: isActive
                      ? AppColors.primary
                      : isCompleted
                          ? _emerald
                          : AppColors.textSecondary,
                ),
                const SizedBox(width: 6),
                Text(
                  '${i + 1}. ${_stepTitles[i]}',
                  style: TextStyle(
                    color: isActive || isCompleted ? Colors.white : AppColors.textSecondary,
                    fontSize: 12,
                    fontWeight: isActive ? FontWeight.bold : FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        );
      }),
    );
  }

  Widget _buildStepCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'STEP ${_currentStep + 1} OF 5 · ${_stepTitles[_currentStep].toUpperCase()}',
            style: const TextStyle(
              color: AppColors.primary,
              fontSize: 11,
              fontWeight: FontWeight.w800,
              letterSpacing: 1.4,
            ),
          ),
          const SizedBox(height: 14),
          _buildCurrentStepBody(),
          const SizedBox(height: 24),
          Row(
            children: [
              if (_currentStep > 0)
                OutlinedButton.icon(
                  onPressed: () => setState(() => _currentStep--),
                  icon: const Icon(Icons.arrow_back_rounded, size: 16),
                  label: const Text('Back'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.white,
                    side: const BorderSide(color: AppColors.glassBorder),
                    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
                  ),
                ),
              const Spacer(),
              if (_currentStep < 4)
                ElevatedButton.icon(
                  onPressed: () => setState(() => _currentStep++),
                  icon: const Icon(Icons.arrow_forward_rounded, size: 17),
                  label: const Text('Next Question', style: TextStyle(fontWeight: FontWeight.bold)),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 14),
                  ),
                )
              else
                ElevatedButton.icon(
                  onPressed: _launchAgentsWithPlan,
                  icon: const Icon(Icons.hub_rounded, size: 18),
                  label: const Text(
                    'Activate 14 AI Agents & Build Plan',
                    style: TextStyle(fontWeight: FontWeight.w900),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 15),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildCurrentStepBody() {
    switch (_currentStep) {
      case 0:
        return StreamBuilder<List<EventTypeModel>>(
          stream: CatalogRepository.streamActiveEventTypes(),
          builder: (context, snapshot) {
            final dbNames = (snapshot.data ?? []).map((e) => e.name).toList();
            final options = dbNames.isNotEmpty ? dbNames : _fallbackEventTypes;
            if (!options.contains(_selectedEventType) && options.isNotEmpty) {
              _selectedEventType = options.first;
            }
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'What type of event are we architecting?',
                  style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: options.map((typeName) {
                    final selected = typeName == _selectedEventType;
                    return ChoiceChip(
                      label: Text(typeName),
                      selected: selected,
                      onSelected: (_) => setState(() => _selectedEventType = typeName),
                      selectedColor: AppColors.primary,
                      backgroundColor: AppColors.surfaceLighter,
                      labelStyle: TextStyle(
                        color: selected ? Colors.black : Colors.white,
                        fontWeight: FontWeight.bold,
                      ),
                    );
                  }).toList(),
                ),
              ],
            );
          },
        );

      case 1:
        return StreamBuilder<List<LocationModel>>(
          stream: LocationRepository.streamLocations(),
          builder: (context, snapshot) {
            final allLocations = snapshot.data ?? [];
            return _buildLocationAndSpaceStep(allLocations);
          },
        );

      case 2:
        final nbcMinAreaSqm = (_guestCount * 1.5).round();
        final nbcExitUnits = (_guestCount / 50).ceil();
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Select your event date and expected guest count',
              style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: _selectedDate,
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 730)),
                    );
                    if (picked != null) setState(() => _selectedDate = picked);
                  },
                  icon: const Icon(Icons.calendar_month_rounded, color: AppColors.primary, size: 18),
                  label: Text(
                    DateFormat('EEE, d MMM yyyy').format(_selectedDate),
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                  ),
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(color: AppColors.primary.withValues(alpha: 0.5)),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  ),
                ),
                const SizedBox(width: 16),
                Text(
                  '${_guestCount.round()} Guests',
                  style: const TextStyle(color: AppColors.primary, fontSize: 22, fontWeight: FontWeight.w900),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Slider(
              value: _guestCount,
              min: 50,
              max: 3000,
              divisions: 59,
              activeColor: AppColors.primary,
              onChanged: (v) => setState(() => _guestCount = v),
            ),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: _emerald.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: _emerald.withValues(alpha: 0.35)),
              ),
              child: Text(
                'NBC 2016 Pre-Check: ~$nbcMinAreaSqm m² hall floor area · ≥ ${(nbcExitUnits * 0.5).toStringAsFixed(1)}m aggregate fire exit width',
                style: const TextStyle(color: _emerald, fontSize: 12, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        );

      case 3:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'What is your comfortable production investment budget?',
              style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: _budgetPresets.map((preset) {
                final selected = _customBudgetCtrl.text.trim().isEmpty && preset == _selectedBudgetLabel;
                return ChoiceChip(
                  label: Text(preset),
                  selected: selected,
                  onSelected: (_) {
                    setState(() {
                      _selectedBudgetLabel = preset;
                      _customBudgetCtrl.clear();
                    });
                  },
                  selectedColor: AppColors.primary,
                  backgroundColor: AppColors.surfaceLighter,
                  labelStyle: TextStyle(
                    color: selected ? Colors.black : Colors.white,
                    fontWeight: FontWeight.bold,
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _customBudgetCtrl,
              onChanged: (_) => setState(() {}),
              style: const TextStyle(color: Colors.white, fontSize: 14),
              decoration: InputDecoration(
                labelText: 'Or enter a custom budget (e.g. ₹35 Lakhs)',
                labelStyle: const TextStyle(color: AppColors.textSecondary),
                filled: true,
                fillColor: AppColors.surfaceLighter,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ],
        );

      default:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Which production services & special touches do you want included?',
              style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _selectedServices.keys.map((srv) {
                final active = _selectedServices[srv] ?? false;
                return FilterChip(
                  label: Text(srv),
                  selected: active,
                  onSelected: (v) => setState(() => _selectedServices[srv] = v),
                  selectedColor: AppColors.primary,
                  backgroundColor: AppColors.surfaceLighter,
                  checkmarkColor: Colors.black,
                  labelStyle: TextStyle(
                    color: active ? Colors.black : Colors.white,
                    fontWeight: FontWeight.w600,
                    fontSize: 12,
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _visionNotesCtrl,
              maxLines: 2,
              style: const TextStyle(color: Colors.white, fontSize: 13),
              decoration: InputDecoration(
                labelText: 'Theme / Musical Act / Cultural Requirements (Optional)',
                labelStyle: const TextStyle(color: AppColors.textSecondary),
                filled: true,
                fillColor: AppColors.surfaceLighter,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ],
        );
    }
  }

  Widget _buildCatalogTemplatesSection() {
    return StreamBuilder<List<EventTypeModel>>(
      stream: CatalogRepository.streamActiveEventTypes(),
      builder: (context, snapshot) {
        final eventTypes = snapshot.data ?? [];
        if (eventTypes.isEmpty) return const SizedBox.shrink();

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'CURATED CATALOG TEMPLATES',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.4,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: eventTypes.map((event) {
                return InkWell(
                  onTap: () => context.push('/planner/details/${event.eventTypeId}'),
                  borderRadius: BorderRadius.circular(14),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.layers_outlined, color: AppColors.primary, size: 16),
                        const SizedBox(width: 8),
                        Text(
                          '${event.name} Packages',
                          style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(width: 6),
                        const Icon(Icons.arrow_forward_ios_rounded, color: AppColors.textSecondary, size: 12),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
        );
      },
    );
  }

  Widget _buildLocationAndSpaceStep(List<LocationModel> allLocations) {
    final countries = allLocations
        .map((l) => l.country.trim())
        .where((c) => c.isNotEmpty)
        .toSet()
        .toList()
      ..sort();
    if (countries.isEmpty) countries.add('India');
    final activeCountry = countries.contains(_selectedCountry) ? _selectedCountry : countries.first;

    final countryLocations = allLocations
        .where((l) => l.country.trim().toLowerCase() == activeCountry.toLowerCase())
        .toList();

    final states = countryLocations
        .map((l) => l.state.trim())
        .where((s) => s.isNotEmpty)
        .toSet()
        .toList()
      ..sort();
    final activeState = states.contains(_selectedState) ? _selectedState : '';

    final stateLocations = activeState.isEmpty
        ? countryLocations
        : countryLocations.where((l) => l.state.trim() == activeState).toList();

    final cityAreaLabels = <String>{};
    final cityAreaMap = <String, LocationModel>{};
    for (final loc in stateLocations) {
      final c = loc.city.trim();
      if (c.isEmpty) continue;
      final a = loc.area.trim();
      final label = a.isNotEmpty ? '$c — $a' : c;
      if (cityAreaLabels.add(label)) {
        cityAreaMap[label] = loc;
      }
    }
    final sortedLabels = cityAreaLabels.toList()..sort();
    final currentLabel = _selectedArea.trim().isNotEmpty
        ? '${_selectedCity.trim()} — ${_selectedArea.trim()}'
        : _selectedCity.trim();
    final activeCityLabel = sortedLabels.contains(currentLabel) ? currentLabel : null;

    final q = _locationSearchQuery.trim().toLowerCase();
    final searchMatches = q.isEmpty
        ? <LocationModel>[]
        : allLocations
            .where((l) =>
                l.city.toLowerCase().contains(q) ||
                l.area.toLowerCase().contains(q) ||
                l.state.toLowerCase().contains(q) ||
                l.country.toLowerCase().contains(q))
            .take(8)
            .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Where is your event, and are you using an Eventalogy venue or your own space?',
          style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 6),
        Text(
          'Selected: $_formattedLocation',
          style: const TextStyle(color: AppColors.primary, fontSize: 12.5, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 14),

        // Quick popular cities
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: _fallbackCities.map((city) {
            final selected = city.toLowerCase() == _selectedCity.toLowerCase() && _selectedArea.isEmpty;
            return ChoiceChip(
              label: Text(city),
              selected: selected,
              onSelected: (_) => setState(() {
                _selectedCountry = 'India';
                _selectedState = '';
                _selectedCity = city;
                _selectedArea = '';
              }),
              selectedColor: AppColors.primary,
              backgroundColor: AppColors.surfaceLighter,
              labelStyle: TextStyle(
                color: selected ? Colors.black : Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.bold,
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 14),

        // Quick search across all locations
        TextField(
          controller: _locationSearchCtrl,
          style: const TextStyle(color: Colors.white, fontSize: 13),
          onChanged: (v) => setState(() => _locationSearchQuery = v),
          decoration: InputDecoration(
            hintText: 'Search country, state, city, or area...',
            hintStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
            prefixIcon: const Icon(Icons.search, color: AppColors.primary, size: 18),
            suffixIcon: _locationSearchQuery.isNotEmpty
                ? IconButton(
                    icon: const Icon(Icons.close, color: AppColors.textSecondary, size: 16),
                    onPressed: () {
                      _locationSearchCtrl.clear();
                      setState(() => _locationSearchQuery = '');
                    },
                  )
                : null,
            filled: true,
            fillColor: const Color(0xFF0E1018),
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: AppColors.glassBorder),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: AppColors.glassBorder),
            ),
          ),
        ),

        if (searchMatches.isNotEmpty) ...[
          const SizedBox(height: 8),
          Container(
            decoration: BoxDecoration(
              color: const Color(0xFF0E1018),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
            ),
            child: Column(
              children: searchMatches.map((loc) {
                final areaPart = loc.area.trim().isNotEmpty ? '${loc.area}, ' : '';
                return ListTile(
                  dense: true,
                  leading: const Icon(Icons.location_on_outlined, color: AppColors.primary, size: 16),
                  title: Text(
                    '$areaPart${loc.city}',
                    style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                  subtitle: Text(
                    '${loc.state}, ${loc.country}',
                    style: const TextStyle(color: AppColors.textSecondary, fontSize: 11),
                  ),
                  onTap: () {
                    setState(() {
                      _selectedCountry = loc.country.isNotEmpty ? loc.country : 'India';
                      _selectedState = loc.state;
                      _selectedCity = loc.city;
                      _selectedArea = loc.area;
                      _locationSearchCtrl.clear();
                      _locationSearchQuery = '';
                    });
                  },
                );
              }).toList(),
            ),
          ),
        ],

        const SizedBox(height: 12),

        // Cascading Country -> State -> City/Area dropdowns
        LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 600;
            final countryDd = _buildDropdownBox(
              label: 'Country',
              value: activeCountry,
              items: countries,
              onChanged: (val) {
                if (val == null) return;
                setState(() {
                  _selectedCountry = val;
                  _selectedState = '';
                  _selectedArea = '';
                });
              },
            );
            final stateDd = _buildDropdownBox(
              label: 'State / Region',
              value: activeState.isEmpty ? 'All States' : activeState,
              items: ['All States', ...states],
              onChanged: (val) {
                setState(() {
                  _selectedState = (val == null || val == 'All States') ? '' : val;
                  _selectedArea = '';
                });
              },
            );
            final cityDd = _buildDropdownBox(
              label: 'City / Area (${sortedLabels.length})',
              value: activeCityLabel,
              hint: 'Select city / area',
              items: sortedLabels,
              onChanged: (val) {
                if (val == null) return;
                final picked = cityAreaMap[val];
                setState(() {
                  if (picked != null) {
                    _selectedCity = picked.city;
                    _selectedArea = picked.area;
                    if (picked.state.isNotEmpty) _selectedState = picked.state;
                  } else {
                    _selectedCity = val;
                    _selectedArea = '';
                  }
                });
              },
            );

            if (isWide) {
              return Row(
                children: [
                  Expanded(flex: 2, child: countryDd),
                  const SizedBox(width: 10),
                  Expanded(flex: 3, child: stateDd),
                  const SizedBox(width: 10),
                  Expanded(flex: 4, child: cityDd),
                ],
              );
            }
            return Column(
              children: [
                Row(
                  children: [
                    Expanded(child: countryDd),
                    const SizedBox(width: 10),
                    Expanded(child: stateDd),
                  ],
                ),
                const SizedBox(height: 10),
                cityDd,
              ],
            );
          },
        ),

        const SizedBox(height: 22),
        const Text(
          'Space & Design Responsibility',
          style: TextStyle(color: AppColors.textSecondary, fontSize: 12, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 10),

        // 2-Option Selector: Eventalogy Venue vs Custom Room / Space
        LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 560;
            final optA = _buildSpaceModeCard(
              mode: 'eventalogy_venue',
              icon: Icons.apartment_rounded,
              title: 'Eventalogy Curated Venue',
              subtitle: 'We provide the venue & handle all CAD floorplans, rigging & design.',
            );
            final optB = _buildSpaceModeCard(
              mode: 'custom',
              icon: Icons.home_work_outlined,
              title: 'Custom Location / My Room',
              subtitle: 'Share indoor/outdoor, room dimensions & photos for our AI & CAD agents.',
            );
            if (isWide) {
              return Row(
                children: [
                  Expanded(child: optA),
                  const SizedBox(width: 12),
                  Expanded(child: optB),
                ],
              );
            }
            return Column(
              children: [
                optA,
                const SizedBox(height: 10),
                optB,
              ],
            );
          },
        ),

        const SizedBox(height: 16),

        if (_spaceMode == 'eventalogy_venue') ...[
          const Text(
            'Preferred Venue Style',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: _venueStyles.map((style) {
              final selected = style == _selectedVenueStyle;
              return ChoiceChip(
                label: Text(style),
                selected: selected,
                onSelected: (_) => setState(() => _selectedVenueStyle = style),
                selectedColor: AppColors.accentBlue,
                backgroundColor: AppColors.surfaceLighter,
                labelStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: _emerald.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: _emerald.withValues(alpha: 0.3)),
            ),
            child: const Row(
              children: [
                Icon(Icons.verified_outlined, color: _emerald, size: 18),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'CAD floorplans, stage sizing, power load & NBC 2016 safety specs are handled by Eventalogy for our listed venues.',
                    style: TextStyle(color: Colors.white, fontSize: 12),
                  ),
                ),
              ],
            ),
          ),
        ] else ...[
          _buildCustomSpaceFields(),
        ],
      ],
    );
  }

  Widget _buildDropdownBox({
    required String label,
    required String? value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
    String? hint,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(
        color: const Color(0xFF0E1018),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(color: AppColors.textSecondary, fontSize: 10, fontWeight: FontWeight.bold),
          ),
          DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: value,
              isExpanded: true,
              isDense: true,
              hint: hint != null
                  ? Text(hint, style: const TextStyle(color: AppColors.textSecondary, fontSize: 13))
                  : null,
              dropdownColor: const Color(0xFF141724),
              style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
              items: items
                  .map((e) => DropdownMenuItem<String>(
                        value: e,
                        child: Text(e, overflow: TextOverflow.ellipsis),
                      ))
                  .toList(),
              onChanged: onChanged,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSpaceModeCard({
    required String mode,
    required IconData icon,
    required String title,
    required String subtitle,
  }) {
    final selected = _spaceMode == mode;
    return InkWell(
      onTap: () => setState(() => _spaceMode = mode),
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: selected ? AppColors.primary.withValues(alpha: 0.12) : const Color(0xFF0E1018),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected ? AppColors.primary : AppColors.glassBorder,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: selected ? AppColors.primary : AppColors.textSecondary, size: 22),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      color: selected ? AppColors.primary : Colors.white,
                      fontSize: 13.5,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    style: const TextStyle(color: AppColors.textSecondary, fontSize: 11.5, height: 1.35),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCustomSpaceFields() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF0E1018),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Custom Space Specifications (For AI & CAD Agents)',
            style: TextStyle(color: AppColors.primary, fontSize: 13, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 10),

          // Indoor / Outdoor / Semi-Covered
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: ['Indoor', 'Outdoor', 'Semi-Covered'].map((env) {
              final selected = _customEnvironment == env;
              return ChoiceChip(
                label: Text(env),
                selected: selected,
                onSelected: (_) => setState(() => _customEnvironment = env),
                selectedColor: AppColors.primary,
                backgroundColor: AppColors.surfaceLighter,
                labelStyle: TextStyle(
                  color: selected ? Colors.black : Colors.white,
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 14),

          // Length, Width, Roof Height
          Row(
            children: [
              Expanded(child: _buildDimInput(_customLengthCtrl, 'Length (ft)', 'e.g. 40')),
              const SizedBox(width: 10),
              Expanded(child: _buildDimInput(_customWidthCtrl, 'Width (ft)', 'e.g. 25')),
              const SizedBox(width: 10),
              Expanded(
                child: _buildDimInput(
                  _customHeightCtrl,
                  _customEnvironment == 'Outdoor' ? 'Clearance (ft)' : 'Roof Height (ft)',
                  _customEnvironment == 'Outdoor' ? 'Open Sky' : 'e.g. 12',
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Photos Upload + URL fallback
          const Text(
            'Space Photos / Floorplan (Optional, up to 5)',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 11.5, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              OutlinedButton.icon(
                onPressed: () async {
                  final picked = await pickSpacePhotos();
                  if (picked.isNotEmpty) {
                    setState(() {
                      for (final p in picked) {
                        if (_customPhotos.length < 5) _customPhotos.add(p);
                      }
                    });
                  }
                },
                icon: const Icon(Icons.add_a_photo_outlined, color: AppColors.primary, size: 16),
                label: const Text(
                  'Upload Room / Site Photos',
                  style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                ),
                style: OutlinedButton.styleFrom(
                  side: BorderSide(color: AppColors.primary.withValues(alpha: 0.5)),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                ),
              ),
              SizedBox(
                width: 240,
                child: TextField(
                  controller: _customPhotoUrlCtrl,
                  style: const TextStyle(color: Colors.white, fontSize: 12),
                  decoration: InputDecoration(
                    hintText: 'Or paste photo URL & tap +',
                    hintStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 11.5),
                    isDense: true,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                    suffixIcon: IconButton(
                      icon: const Icon(Icons.add_circle_outline, color: AppColors.primary, size: 18),
                      onPressed: () {
                        final u = _customPhotoUrlCtrl.text.trim();
                        if (u.isNotEmpty) {
                          setState(() {
                            _customPhotoUrls.add(u);
                            _customPhotoUrlCtrl.clear();
                          });
                        }
                      },
                    ),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(10),
                      borderSide: const BorderSide(color: AppColors.glassBorder),
                    ),
                  ),
                ),
              ),
            ],
          ),

          if (_customPhotos.isNotEmpty || _customPhotoUrls.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ..._customPhotos.asMap().entries.map((entry) {
                  return Chip(
                    avatar: const Icon(Icons.image_outlined, color: AppColors.primary, size: 16),
                    label: Text(entry.value.name, style: const TextStyle(color: Colors.white, fontSize: 11)),
                    deleteIcon: const Icon(Icons.close, size: 14, color: AppColors.textSecondary),
                    onDeleted: () => setState(() => _customPhotos.removeAt(entry.key)),
                    backgroundColor: AppColors.surfaceLighter,
                  );
                }),
                ..._customPhotoUrls.asMap().entries.map((entry) {
                  return Chip(
                    avatar: const Icon(Icons.link, color: AppColors.primary, size: 16),
                    label: Text(
                      entry.value.length > 26 ? '${entry.value.substring(0, 26)}...' : entry.value,
                      style: const TextStyle(color: Colors.white, fontSize: 11),
                    ),
                    deleteIcon: const Icon(Icons.close, size: 14, color: AppColors.textSecondary),
                    onDeleted: () => setState(() => _customPhotoUrls.removeAt(entry.key)),
                    backgroundColor: AppColors.surfaceLighter,
                  );
                }),
              ],
            ),
          ],

          const SizedBox(height: 12),
          TextField(
            controller: _customNotesCtrl,
            style: const TextStyle(color: Colors.white, fontSize: 12.5),
            decoration: InputDecoration(
              labelText: 'Access, Pillars, or Power Notes (Optional)',
              labelStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 12),
              hintText: 'e.g. 2nd floor terrace, 8ft door width, 3-phase power available',
              hintStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 11.5),
              isDense: true,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: const BorderSide(color: AppColors.glassBorder),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDimInput(TextEditingController ctrl, String label, String hint) {
    return TextField(
      controller: ctrl,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 11),
        hintText: hint,
        hintStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 12),
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.glassBorder),
        ),
      ),
    );
  }
}
