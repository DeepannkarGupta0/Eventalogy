import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/responsive_web_container.dart';
import '../../../core/widgets/web_nav_bar.dart';
import '../../../models/event_type_model.dart';
import '../../../models/location_model.dart';
import '../../../services/auth_state_notifier.dart';
import '../../../services/firestore/catalog_repository.dart';
import '../../../services/firestore/location_repository.dart';
import '../shell/user_shell_screen.dart';
import 'india_locations_catalog.dart';
import 'web_photo_picker_stub.dart'
    if (dart.library.html) 'web_photo_picker_web.dart';

class UserPlannerView extends StatefulWidget {
  final Stream<List<EventTypeModel>>? eventTypesStream;
  final Stream<List<LocationModel>>? locationsStream;
  final void Function(Map<String, dynamic> launchPayload)? onLaunchPlan;

  const UserPlannerView({
    super.key,
    this.eventTypesStream,
    this.locationsStream,
    this.onLaunchPlan,
  });

  @override
  State<UserPlannerView> createState() => _UserPlannerViewState();
}

class _UserPlannerViewState extends State<UserPlannerView> {
  static const double _sliderMinGuests = 20;
  static const double _sliderMaxGuests = 5000;

  StreamSubscription<List<EventTypeModel>>? _eventTypesSub;
  StreamSubscription<List<LocationModel>>? _locationsSub;
  List<EventTypeModel> _eventTypes = const [];
  List<LocationModel> _locations = const [];

  int _currentStep = 0;

  // Step 1: Event Type & Optional Title
  String _selectedEventTypeOption = '';
  final TextEditingController _customEventTypeCtrl = TextEditingController();
  final TextEditingController _eventTitleCtrl = TextEditingController();
  String? _step1Error;

  // Step 2: Cascading Country -> State -> City -> Optional Area & Space Mode
  String _selectedCountry = '';
  String _selectedState = '';
  String _selectedCityOption = '';
  final TextEditingController _customCountryCtrl = TextEditingController();
  final TextEditingController _customStateCtrl = TextEditingController();
  final TextEditingController _customCityCtrl = TextEditingController();
  final TextEditingController _areaCtrl = TextEditingController();
  String? _step2Error;

  String _spaceMode = 'eventalogy_venue';
  String _selectedVenueStyleOption = kDefaultVenueStyles.first;
  final TextEditingController _customVenueStyleCtrl = TextEditingController();
  String _customEnvironment = 'Indoor';
  final TextEditingController _customLengthCtrl = TextEditingController();
  final TextEditingController _customWidthCtrl = TextEditingController();
  final TextEditingController _customHeightCtrl = TextEditingController();
  String _customRoomShape = 'rect';
  final TextEditingController _customNotchWidthCtrl = TextEditingController();
  final TextEditingController _customNotchDepthCtrl = TextEditingController();
  final TextEditingController _customNotesCtrl = TextEditingController();
  final TextEditingController _customPhotoUrlCtrl = TextEditingController();
  final List<PickedSpacePhoto> _customPhotos = [];
  final List<String> _customPhotoUrls = [];

  // Step 3: Date & Guest Scale (bidirectional slider + exact numeric input)
  DateTime _selectedDate = DateTime.now().add(const Duration(days: 45));
  int _guestCount = 0;
  late final TextEditingController _guestCountCtrl;
  String? _step3Error;

  // Step 4: Budget Scope
  String _selectedBudgetLabel = '';
  final TextEditingController _customBudgetCtrl = TextEditingController();
  String? _step4Error;

  // Step 5: Services & Vision
  final Map<String, bool> _selectedServices = {
    'Venue & Banquet': false,
    'Concert Audio & PA': false,
    'Intelligent Lighting & Truss': false,
    'Mandap / Stage Decor': false,
    'Royal Catering': false,
    'Photography & Film': false,
    'Power Generators & Backup': false,
    'Guest Hospitality & Logistics': false,
  };
  bool _catalogLoadFailed = false;
  bool _locationsLoadFailed = false;
  final TextEditingController _customServiceCtrl = TextEditingController();
  final TextEditingController _visionNotesCtrl = TextEditingController();

  static const List<String> _stepTitles = [
    'Event type',
    'Location & room',
    'Date & guests',
    'Budget',
    'Services',
  ];

  static const List<String> _stepHelp = [
    'Start with the occasion. Pick a type or choose Other to type your own.',
    'Choose country, state and city first. Then pick a listed venue style or your own room.',
    'Set the date and how many guests you expect so the plan can size the space.',
    'Give a total budget. You can ask the assistant to adjust it later.',
    'Pick the services you need and add any must-have notes for the plan.',
  ];

  @override
  void initState() {
    super.initState();
    _guestCountCtrl = TextEditingController();

    final eventStream = widget.eventTypesStream ?? _safeEventTypesStream();
    _eventTypesSub = eventStream.listen(
      (items) {
        if (!mounted) return;
        setState(() {
          _eventTypes = items;
          _catalogLoadFailed = false;
        });
      },
      onError: (_) {
        if (mounted) setState(() => _catalogLoadFailed = true);
      },
    );

    final locStream = widget.locationsStream ?? _safeLocationsStream();
    _locationsSub = locStream.listen(
      (items) {
        if (!mounted) return;
        setState(() {
          _locations = items;
          _locationsLoadFailed = false;
        });
      },
      onError: (_) {
        if (mounted) setState(() => _locationsLoadFailed = true);
      },
    );
  }

  Stream<List<EventTypeModel>> _safeEventTypesStream() {
    try {
      return CatalogRepository.streamActiveEventTypes();
    } catch (_) {
      return Stream.value(const <EventTypeModel>[]);
    }
  }

  Stream<List<LocationModel>> _safeLocationsStream() {
    try {
      return LocationRepository.streamLocations();
    } catch (_) {
      return Stream.value(const <LocationModel>[]);
    }
  }

  @override
  void dispose() {
    _eventTypesSub?.cancel();
    _locationsSub?.cancel();
    _customEventTypeCtrl.dispose();
    _eventTitleCtrl.dispose();
    _customCountryCtrl.dispose();
    _customStateCtrl.dispose();
    _customCityCtrl.dispose();
    _areaCtrl.dispose();
    _customVenueStyleCtrl.dispose();
    _customLengthCtrl.dispose();
    _customWidthCtrl.dispose();
    _customHeightCtrl.dispose();
    _customNotchWidthCtrl.dispose();
    _customNotchDepthCtrl.dispose();
    _customNotesCtrl.dispose();
    _customPhotoUrlCtrl.dispose();
    _guestCountCtrl.dispose();
    _customBudgetCtrl.dispose();
    _customServiceCtrl.dispose();
    _visionNotesCtrl.dispose();
    super.dispose();
  }

  String get _effectiveEventType {
    if (_selectedEventTypeOption == kOtherCustomEventOption) {
      final custom = _customEventTypeCtrl.text.trim();
      return custom.isNotEmpty ? custom : 'Custom Event';
    }
    return _selectedEventTypeOption.trim();
  }

  String get _effectiveCountry {
    if (_selectedCountry == kOtherCustomCountryOption) {
      final custom = _customCountryCtrl.text.trim();
      return custom.isNotEmpty ? custom : 'International';
    }
    return _selectedCountry;
  }

  String get _effectiveState {
    if (_selectedCountry == kOtherCustomCountryOption) {
      return _customStateCtrl.text.trim();
    }
    return _selectedState;
  }

  String get _effectiveCity {
    if (_selectedCountry == kOtherCustomCountryOption ||
        _selectedCityOption == kOtherCustomCityOption) {
      final custom = _customCityCtrl.text.trim();
      return custom.isNotEmpty ? custom : 'Custom City';
    }
    return _selectedCityOption;
  }

  String get _effectiveVenueStyle {
    if (_selectedVenueStyleOption == kOtherCustomVenueStyleOption) {
      final custom = _customVenueStyleCtrl.text.trim();
      return custom.isNotEmpty ? custom : 'Custom Venue Style';
    }
    return _selectedVenueStyleOption;
  }

  String get _effectiveBudget => _customBudgetCtrl.text.trim().isNotEmpty
      ? _customBudgetCtrl.text.trim()
      : _selectedBudgetLabel;

  String get _formattedLocation {
    final area = _areaCtrl.text.trim();
    final city = _effectiveCity;
    final state = _effectiveState;
    final country = _effectiveCountry;
    final parts = <String>[
      if (area.isNotEmpty) area,
      if (city.isNotEmpty) city,
      if (state.isNotEmpty) state,
      if (country.isNotEmpty) country,
    ];
    return parts.isEmpty ? 'Location not selected' : parts.join(', ');
  }

  // ─── Validation & Navigation ──────────────────────────────────────────────

  bool _validateStep(int index) {
    if (index == 0) {
      if (_selectedEventTypeOption.trim().isEmpty) {
        setState(
          () => _step1Error =
              'Choose an event type or pick "Other / Custom Event".',
        );
        return false;
      }
      if (_selectedEventTypeOption == kOtherCustomEventOption &&
          _customEventTypeCtrl.text.trim().isEmpty) {
        setState(() => _step1Error = 'Please enter your custom event type.');
        return false;
      }
      if (_step1Error != null) setState(() => _step1Error = null);
      return true;
    }

    if (index == 1) {
      if (_selectedCountry.trim().isEmpty) {
        setState(() => _step2Error = 'Choose a country.');
        return false;
      }
      final needsCustomCountry = _selectedCountry == kOtherCustomCountryOption;
      if (needsCustomCountry && _customCountryCtrl.text.trim().isEmpty) {
        setState(() => _step2Error = 'Please enter the country name.');
        return false;
      }
      if (!needsCustomCountry && _selectedState.trim().isEmpty) {
        setState(() => _step2Error = 'Choose a state or region.');
        return false;
      }
      if (_selectedCityOption.trim().isEmpty) {
        setState(() => _step2Error = 'Choose a city or town.');
        return false;
      }
      final needsCustomCity =
          needsCustomCountry || _selectedCityOption == kOtherCustomCityOption;
      if (needsCustomCity && _customCityCtrl.text.trim().isEmpty) {
        setState(() => _step2Error = 'Please enter your city or town name.');
        return false;
      }
      if (_spaceMode == 'eventalogy_venue' &&
          _selectedVenueStyleOption == kOtherCustomVenueStyleOption &&
          _customVenueStyleCtrl.text.trim().isEmpty) {
        setState(
          () => _step2Error = 'Please specify your preferred venue style.',
        );
        return false;
      }
      if (_step2Error != null) setState(() => _step2Error = null);
      return true;
    }

    if (index == 2) {
      final entered = int.tryParse(_guestCountCtrl.text.trim());
      if (entered == null || entered <= 0) {
        setState(() => _step3Error = 'Enter how many guests you expect.');
        return false;
      }
      if (entered > _sliderMaxGuests.toInt()) {
        setState(
          () => _step3Error = 'Enter up to ${_sliderMaxGuests.toInt()} guests.',
        );
        return false;
      }
      if (_step3Error != null) setState(() => _step3Error = null);
      return true;
    }

    if (index == 3) {
      final custom = _customBudgetCtrl.text.trim();
      if (custom.isEmpty && _selectedBudgetLabel.trim().isEmpty) {
        setState(
          () => _step4Error = 'Choose a budget range or enter a custom amount.',
        );
        return false;
      }
      if (custom.isNotEmpty && !RegExp(r'\d').hasMatch(custom)) {
        setState(
          () => _step4Error = 'Enter a budget amount or pick a preset above.',
        );
        return false;
      }
      if (_step4Error != null) setState(() => _step4Error = null);
      return true;
    }

    return true;
  }

  void _goToStep(int target) {
    if (target == _currentStep) return;
    if (target > _currentStep) {
      for (int i = _currentStep; i < target; i++) {
        if (!_validateStep(i)) {
          if (_currentStep != i) setState(() => _currentStep = i);
          return;
        }
      }
    }
    setState(() => _currentStep = target);
  }

  void _addCustomService() {
    final raw = _customServiceCtrl.text.trim();
    if (raw.isEmpty) return;
    setState(() {
      _selectedServices[raw] = true;
      _customServiceCtrl.clear();
    });
  }

  void _onGuestInputChanged(String raw) {
    final parsed = int.tryParse(raw.trim());
    if (parsed == null || parsed <= 0) {
      if (mounted) {
        setState(() {
          _guestCount = 0;
          if (_step3Error != null) _step3Error = null;
        });
      }
      return;
    }
    setState(() {
      _guestCount = parsed;
      if (_step3Error != null) _step3Error = null;
    });
  }

  void _onGuestSliderChanged(double value) {
    final rounded = value.round();
    setState(() {
      _guestCount = rounded;
      _step3Error = null;
      _guestCountCtrl.value = TextEditingValue(
        text: '$rounded',
        selection: TextSelection.collapsed(offset: '$rounded'.length),
      );
    });
  }

  void _showSignInDialog() {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text(
          'Sign in to build your plan',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 18,
            fontWeight: FontWeight.w600,
          ),
        ),
        content: const Text(
          'Sign in to save this plan to your account and continue to venue and vendor matching. Answers entered before signing in are not saved.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13.5,
            height: 1.4,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Not now'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              context.push('/login');
            },
            child: const Text('Sign in'),
          ),
        ],
      ),
    );
  }

  void _launchAgentsWithPlan() {
    for (int i = 0; i < _stepTitles.length; i++) {
      if (!_validateStep(i)) {
        if (_currentStep != i) setState(() => _currentStep = i);
        return;
      }
    }

    if (widget.onLaunchPlan == null && !authStateNotifier.isAuthenticated) {
      _showSignInDialog();
      return;
    }

    final chosenServices = _selectedServices.entries
        .where((e) => e.value)
        .map((e) => e.key)
        .toList();
    final formattedDate = DateFormat('yyyy-MM-dd').format(_selectedDate);
    final guests = _guestCount > 0 ? _guestCount : 1;
    final notes = _visionNotesCtrl.text.trim();
    final eventTitle = _eventTitleCtrl.text.trim();

    final isCustom = _spaceMode == 'custom';
    final len = _customLengthCtrl.text.trim();
    final wid = _customWidthCtrl.text.trim();
    final hgt = _customHeightCtrl.text.trim();
    final customNotes = _customNotesCtrl.text.trim();
    final totalPhotos = _customPhotos.length + _customPhotoUrls.length;

    final promptBuffer = StringBuffer()
      ..writeln('Create a full production plan from my 5-step brief:')
      ..writeln(
        '1. Event Type: $_effectiveEventType'
        '${eventTitle.isNotEmpty ? ' ("$eventTitle")' : ''}',
      )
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
        promptBuffer.writeln(
          '   Space Photo URLs: ${_customPhotoUrls.join(", ")}',
        );
      }
      if (customNotes.isNotEmpty) {
        promptBuffer.writeln('   Custom Space Notes: $customNotes');
      }
      promptBuffer.writeln(
        '   Note: Please design a custom layout for this space.',
      );
    } else {
      promptBuffer.writeln(
        '   Space Mode: Eventalogy Curated Venue ($_effectiveVenueStyle) — Eventalogy handles CAD design & production specs.',
      );
    }

    promptBuffer
      ..writeln('3. Date & Guest Count: $formattedDate for $guests guests')
      ..writeln('4. Target Budget: $_effectiveBudget')
      ..writeln(
        '5. Required Services: ${chosenServices.isEmpty ? "Full Production" : chosenServices.join(", ")}',
      );
    if (notes.isNotEmpty) {
      promptBuffer.writeln('Additional Vision & Notes: $notes');
    }

    final initialRequirements = <String, dynamic>{
      'eventType': _effectiveEventType,
      if (eventTitle.isNotEmpty) 'eventTitle': eventTitle,
      'location': _effectiveCity,
      'city': _effectiveCity,
      'fullLocation': _formattedLocation,
      'country': _effectiveCountry,
      'state': _effectiveState,
      'area': _areaCtrl.text.trim(),
      'spaceMode': _spaceMode,
      if (!isCustom) 'venueStyle': _effectiveVenueStyle,
      if (isCustom)
        'customSpace': {
          'environment': _customEnvironment,
          'lengthFt': double.tryParse(len),
          'widthFt': double.tryParse(wid),
          'ceilingHeightFt': double.tryParse(hgt),
          'shape': _customRoomShape,
          if (_customRoomShape == 'l_shape') ...{
            'notchWidthFt': double.tryParse(_customNotchWidthCtrl.text.trim()),
            'notchDepthFt': double.tryParse(_customNotchDepthCtrl.text.trim()),
          },
          'photoNames': _customPhotos.map((p) => p.name).toList(),
          'photoUrls': _customPhotoUrls,
          'notes': customNotes,
        },
      'dateStr': formattedDate,
      'guestCount': guests,
      'budgetStr': _effectiveBudget,
      'preferences': [
        isCustom ? 'Custom $_customEnvironment Space' : _effectiveVenueStyle,
        ...chosenServices,
        if (notes.isNotEmpty) notes,
      ],
    };

    final launchPayload = <String, dynamic>{
      'initialMessage': promptBuffer.toString().trim(),
      'initialRequirements': initialRequirements,
      'autoOpenWorkspace': true,
    };

    if (widget.onLaunchPlan != null) {
      widget.onLaunchPlan!(launchPayload);
      return;
    }

    context.push('/ai-chat', extra: launchPayload);
  }

  // ─── Build ────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;
    final hasShell = UserShellScreen.maybeOf(context) != null;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: isDesktop
          ? (hasShell ? null : const WebNavBar(currentIndex: 1))
          : AppBar(
              backgroundColor: AppColors.background,
              elevation: 0,
              title: const Text(
                'Event Planner',
                style: TextStyle(
                  fontSize: 16,
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => context.push('/ai-chat'),
                  child: const Text(
                    'AI Workspace',
                    style: TextStyle(
                      color: AppColors.primary,
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
              bottom: const PreferredSize(
                preferredSize: Size.fromHeight(1),
                child: Divider(height: 1, color: AppColors.glassBorder),
              ),
            ),
      body: SingleChildScrollView(
        padding: EdgeInsets.only(
          top: isDesktop ? 32 : 20,
          bottom: isDesktop ? 64 : 112,
        ),
        child: ResponsiveWebContainer(
          maxWidth: 1040,
          padding: EdgeInsets.symmetric(horizontal: isDesktop ? 28 : 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildHeader(isDesktop),
              ListenableBuilder(
                listenable: authStateNotifier,
                builder: (context, _) {
                  if (authStateNotifier.isAuthenticated ||
                      widget.onLaunchPlan != null) {
                    return const SizedBox.shrink();
                  }
                  return Padding(
                    padding: const EdgeInsets.only(top: 16),
                    child: _buildSignInBanner(),
                  );
                },
              ),
              const SizedBox(height: 24),
              _buildStepProgressBar(),
              const SizedBox(height: 18),
              _buildStepCard(isDesktop),
              const SizedBox(height: 30),
              _buildCatalogTemplatesSection(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(bool isDesktop) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(width: 22, height: 1.5, color: AppColors.primary),
                  const SizedBox(width: 10),
                  const Text(
                    'Event Planner',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
              SizedBox(height: isDesktop ? 16 : 12),
              Text(
                'Plan your event in 5 quick steps.',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: isDesktop ? 32 : 24,
                  fontWeight: FontWeight.w700,
                  letterSpacing: isDesktop ? -0.9 : -0.5,
                  height: 1.15,
                ),
              ),
              const SizedBox(height: 10),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 640),
                child: Text(
                  'Answer a few questions about your event. We turn them into a venue and crew shortlist, a budget outline and a safety-checked layout.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: isDesktop ? 14.5 : 13.5,
                    height: 1.5,
                  ),
                ),
              ),
            ],
          ),
        ),
        if (isDesktop) ...[
          const SizedBox(width: 20),
          OutlinedButton.icon(
            onPressed: () => context.push('/ai-chat'),
            icon: const Icon(
              Icons.forum_outlined,
              size: 16,
              color: AppColors.primary,
            ),
            label: const Text(
              'Open AI Workspace',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13,
                fontWeight: FontWeight.w500,
              ),
            ),
            style: OutlinedButton.styleFrom(
              backgroundColor: AppColors.surface,
              side: const BorderSide(color: AppColors.glassBorder),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildSignInBanner() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.lock_outline_rounded,
            size: 17,
            color: AppColors.textSecondary,
          ),
          const SizedBox(width: 10),
          const Expanded(
            child: Text(
              'You can fill this in now. Sign in to save your plan and continue to the workspace.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
                height: 1.35,
              ),
            ),
          ),
          TextButton(
            onPressed: () => context.push('/login'),
            child: const Text(
              'Sign in',
              style: TextStyle(
                color: AppColors.primary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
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
        return InkWell(
          onTap: () => _goToStep(i),
          borderRadius: BorderRadius.circular(10),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: isActive
                  ? AppColors.primary.withValues(alpha: 0.12)
                  : AppColors.surface,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: isActive
                    ? AppColors.primary.withValues(alpha: 0.6)
                    : isCompleted
                    ? AppColors.success.withValues(alpha: 0.4)
                    : AppColors.glassBorder,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  isCompleted
                      ? Icons.check_circle_rounded
                      : Icons.circle_outlined,
                  size: 14,
                  color: isActive
                      ? AppColors.primary
                      : isCompleted
                      ? AppColors.success
                      : AppColors.textSecondary,
                ),
                const SizedBox(width: 7),
                Text(
                  '${i + 1}. ${_stepTitles[i]}',
                  style: TextStyle(
                    color: isActive || isCompleted
                        ? AppColors.textPrimary
                        : AppColors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: isActive ? FontWeight.w600 : FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        );
      }),
    );
  }

  Widget _buildStepCard(bool isDesktop) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(isDesktop ? 32 : 20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 28,
                height: 28,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.14),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: AppColors.primary.withValues(alpha: 0.5),
                  ),
                ),
                child: Text(
                  '${_currentStep + 1}',
                  style: const TextStyle(
                    color: AppColors.primary,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _stepTitles[_currentStep],
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 17,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Step ${_currentStep + 1} of 5 · ${_stepHelp[_currentStep]}',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          _buildCurrentStepBody(),
          const SizedBox(height: 24),
          const Divider(height: 1, color: AppColors.glassBorder),
          const SizedBox(height: 18),
          Row(
            children: [
              if (_currentStep > 0) ...[
                OutlinedButton.icon(
                  onPressed: () => setState(() => _currentStep--),
                  icon: const Icon(Icons.arrow_back_rounded, size: 16),
                  label: const Text('Back'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.textPrimary,
                    side: const BorderSide(color: AppColors.glassBorder),
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 13,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
              ],
              Expanded(
                child: _currentStep < 4
                    ? ElevatedButton.icon(
                        key: const Key('planner-next-btn'),
                        onPressed: () {
                          if (_validateStep(_currentStep) && _currentStep < 4) {
                            setState(() => _currentStep++);
                          }
                        },
                        icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                        label: const Text(
                          'Continue',
                          style: TextStyle(fontWeight: FontWeight.w600),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.black,
                          elevation: 0,
                          minimumSize: const Size(0, 46),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 13,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      )
                    : ElevatedButton.icon(
                        key: const Key('planner-launch-btn'),
                        onPressed: _launchAgentsWithPlan,
                        icon: const Icon(Icons.fact_check_outlined, size: 17),
                        label: const Text(
                          'Build My Event Plan',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.black,
                          elevation: 0,
                          minimumSize: const Size(0, 46),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 14,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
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
        return _buildStep1EventType();
      case 1:
        return _buildStep2LocationAndSpace(_locations);
      case 2:
        return _buildStep3DateAndScale();
      case 3:
        return _buildStep4Budget();
      default:
        return _buildStep5ServicesAndVision();
    }
  }

  // ── Step 1: Event Type + Custom Type + Optional Title ─────────────────────
  Widget _buildStep1EventType() {
    final options = mergeEventTypes(_eventTypes);
    final activeOption = options.contains(_selectedEventTypeOption)
        ? _selectedEventTypeOption
        : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'What kind of event are you planning?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Pick a format from the list, or choose "Other / Custom Event" to enter your own.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            height: 1.4,
          ),
        ),
        const SizedBox(height: 16),
        _buildDropdownBox(
          dropdownKey: const Key('step1-event-type-dropdown'),
          label: 'Event Type',
          value: activeOption,
          items: options,
          onChanged: (val) {
            if (val == null) return;
            setState(() {
              _selectedEventTypeOption = val;
              _step1Error = null;
            });
          },
        ),
        if (activeOption == kOtherCustomEventOption) ...[
          const SizedBox(height: 14),
          _buildMinimalTextField(
            fieldKey: const Key('step1-custom-event-input'),
            controller: _customEventTypeCtrl,
            label: 'Custom Event Type *',
            hint: 'e.g. Product Launch Afterparty, Hackathon, Alumni Gala',
            onChanged: (_) {
              if (_step1Error != null) setState(() => _step1Error = null);
            },
          ),
        ],
        if (_step1Error != null) ...[
          const SizedBox(height: 10),
          _inlineError(_step1Error!),
        ],
        const SizedBox(height: 14),
        _buildMinimalTextField(
          fieldKey: const Key('step1-event-title-input'),
          controller: _eventTitleCtrl,
          label: 'Event Name (Optional)',
          hint: 'e.g. Acme Q4 Leadership Summit',
        ),
      ],
    );
  }

  // ── Step 2: Location & Space ──────────────────────────────────────────────
  Widget _buildStep2LocationAndSpace(List<LocationModel> allLocations) {
    final catalog = buildLocationCatalog(allLocations);
    final countries = [...catalog.keys, kOtherCustomCountryOption];
    final activeCountry = countries.contains(_selectedCountry)
        ? _selectedCountry
        : null;
    final isInternational = activeCountry == kOtherCustomCountryOption;

    final statesForCountry = activeCountry == null || isInternational
        ? const <String>[]
        : (catalog[activeCountry]?.keys.toList() ?? const <String>[]);
    final activeState = statesForCountry.contains(_selectedState)
        ? _selectedState
        : null;

    final citiesForState =
        activeCountry == null || isInternational || activeState == null
        ? const <String>[]
        : (catalog[activeCountry]?[activeState] ?? const <String>[]);
    final cityDropdownItems = [
      ...citiesForState,
      if (citiesForState.isNotEmpty || isInternational) kOtherCustomCityOption,
    ];
    final activeCityOption = cityDropdownItems.contains(_selectedCityOption)
        ? _selectedCityOption
        : null;

    final venueStyleItems = [
      ...kDefaultVenueStyles,
      kOtherCustomVenueStyleOption,
    ];
    final activeVenueStyle = venueStyleItems.contains(_selectedVenueStyleOption)
        ? _selectedVenueStyleOption
        : venueStyleItems.first;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Where is it, and what space are we working with?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          'Selected: $_formattedLocation',
          style: const TextStyle(
            color: AppColors.primaryLight,
            fontSize: 12.5,
            fontWeight: FontWeight.w500,
          ),
        ),
        if (_locationsLoadFailed) ...[
          const SizedBox(height: 8),
          const Text(
            "Saved locations couldn't be loaded. You can still pick from the built-in city list.",
            style: TextStyle(
              color: AppColors.warning,
              fontSize: 12.5,
              height: 1.35,
            ),
          ),
        ],
        const SizedBox(height: 16),
        LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 640;

            final countryDd = _buildDropdownBox(
              dropdownKey: const Key('step2-country-dropdown'),
              label: 'Country',
              value: activeCountry,
              items: countries,
              onChanged: (val) {
                if (val == null) return;
                final nextStates = catalog[val]?.keys.toList() ?? const [];
                final nextState = nextStates.isNotEmpty ? nextStates.first : '';
                final nextCities = nextState.isNotEmpty
                    ? (catalog[val]?[nextState] ?? const <String>[])
                    : const <String>[];
                setState(() {
                  _selectedCountry = val;
                  _step2Error = null;
                  if (val == kOtherCustomCountryOption) {
                    _selectedState = '';
                    _selectedCityOption = kOtherCustomCityOption;
                    _customCityCtrl.clear();
                  } else {
                    _selectedState = nextState;
                    _selectedCityOption = nextCities.isNotEmpty
                        ? nextCities.first
                        : kOtherCustomCityOption;
                    _customCityCtrl.clear();
                  }
                });
              },
            );

            if (isInternational) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  countryDd,
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: _buildMinimalTextField(
                          fieldKey: const Key('step2-custom-country-input'),
                          controller: _customCountryCtrl,
                          label: 'Country Name *',
                          hint: 'e.g. UAE, Singapore, UK',
                          onChanged: (_) => setState(() {}),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _buildMinimalTextField(
                          fieldKey: const Key('step2-custom-state-input'),
                          controller: _customStateCtrl,
                          label: 'State / Emirate / Region',
                          hint: 'e.g. Dubai',
                          onChanged: (_) => setState(() {}),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  _buildMinimalTextField(
                    fieldKey: const Key('step2-custom-city-input'),
                    controller: _customCityCtrl,
                    label: 'City / Town *',
                    hint: 'Enter city or town',
                    onChanged: (_) {
                      if (_step2Error != null) {
                        setState(() => _step2Error = null);
                      } else {
                        setState(() {});
                      }
                    },
                  ),
                ],
              );
            }

            final stateDd = _buildDropdownBox(
              dropdownKey: const Key('step2-state-dropdown'),
              label: 'State / UT',
              value: activeState,
              items: statesForCountry,
              hint: activeCountry == null ? 'Select country first' : 'Select',
              onChanged: (val) {
                if (val == null || activeCountry == null) return;
                final nextCities =
                    catalog[activeCountry]?[val] ?? const <String>[];
                setState(() {
                  _selectedState = val;
                  _selectedCityOption = nextCities.isNotEmpty
                      ? nextCities.first
                      : kOtherCustomCityOption;
                  _customCityCtrl.clear();
                  _step2Error = null;
                });
              },
            );

            final cityDd = _buildDropdownBox(
              dropdownKey: const Key('step2-city-dropdown'),
              label: activeState == null
                  ? 'City'
                  : 'City (${citiesForState.length} in $activeState)',
              value: activeCityOption,
              items: cityDropdownItems,
              hint: activeCountry == null
                  ? 'Select country first'
                  : (activeState == null ? 'Select state first' : 'Select'),
              onChanged: (val) {
                if (val == null) return;
                setState(() {
                  _selectedCityOption = val;
                  if (val != kOtherCustomCityOption) {
                    _customCityCtrl.clear();
                  }
                  _step2Error = null;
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
                  Expanded(flex: 3, child: cityDd),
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
        if (!isInternational && activeCityOption == kOtherCustomCityOption) ...[
          const SizedBox(height: 12),
          _buildMinimalTextField(
            fieldKey: const Key('step2-custom-city-input'),
            controller: _customCityCtrl,
            label: 'Custom City / Town *',
            hint: activeState == null
                ? 'Enter any city or town'
                : 'Enter any city or town in $activeState',
            onChanged: (_) {
              if (_step2Error != null) {
                setState(() => _step2Error = null);
              } else {
                setState(() {});
              }
            },
          ),
        ],
        const SizedBox(height: 12),
        _buildMinimalTextField(
          fieldKey: const Key('step2-area-input'),
          controller: _areaCtrl,
          label: 'Area / Locality (Optional)',
          hint: 'e.g. Naya Raipur, Bandra West, Aerocity',
          onChanged: (_) => setState(() {}),
        ),
        if (_step2Error != null) ...[
          const SizedBox(height: 10),
          _inlineError(_step2Error!),
        ],
        const SizedBox(height: 24),
        const Text(
          'Who handles the venue?',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 10),
        LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 560;
            final optA = _buildSpaceModeCard(
              mode: 'eventalogy_venue',
              icon: Icons.apartment_outlined,
              title: 'Eventalogy finds the venue',
              subtitle: 'We source a verified venue and check layout, power and safety.',
            );
            final optB = _buildSpaceModeCard(
              mode: 'custom',
              icon: Icons.home_work_outlined,
              title: 'I have my own space',
              subtitle: 'Share your room or site details and photos so we can plan around it.',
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
            return Column(children: [optA, const SizedBox(height: 10), optB]);
          },
        ),
        const SizedBox(height: 16),
        if (_spaceMode == 'eventalogy_venue') ...[
          _buildDropdownBox(
            dropdownKey: const Key('step2-venue-style-dropdown'),
            label: 'Preferred Venue Style',
            value: activeVenueStyle,
            items: venueStyleItems,
            onChanged: (val) {
              if (val == null) return;
              setState(() {
                _selectedVenueStyleOption = val;
                _step2Error = null;
              });
            },
          ),
          if (activeVenueStyle == kOtherCustomVenueStyleOption) ...[
            const SizedBox(height: 12),
            _buildMinimalTextField(
              fieldKey: const Key('step2-custom-venue-style-input'),
              controller: _customVenueStyleCtrl,
              label: 'Custom Venue Style *',
              hint: 'e.g. Glass Atrium, Museum Courtyard, Private Yacht',
              onChanged: (_) {
                if (_step2Error != null) setState(() => _step2Error = null);
              },
            ),
          ],
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(13),
            decoration: BoxDecoration(
              color: AppColors.surfaceLighter,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: const Row(
              children: [
                Icon(
                  Icons.verified_outlined,
                  color: AppColors.success,
                  size: 17,
                ),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'We check capacity, power and safety requirements for every curated venue.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                      height: 1.35,
                    ),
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

  // ── Step 3: Date & Scale ──────────────────────────────────────────────────
  Widget _buildStep3DateAndScale() {
    final safeGuests = _guestCount > 0 ? _guestCount : 0;
    final estimatedAreaSqm = (safeGuests * 1.5).round();
    final exitUnits = (safeGuests / 50).ceil();
    final sliderValue =
        (_guestCount > 0 ? _guestCount.toDouble() : _sliderMinGuests).clamp(
          _sliderMinGuests,
          _sliderMaxGuests,
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'When is it, and how many guests?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Choose the event date and expected headcount. You can fine-tune later.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            height: 1.4,
          ),
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 16,
          runSpacing: 12,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            OutlinedButton.icon(
              key: const Key('step3-date-button'),
              onPressed: () async {
                final picked = await showDatePicker(
                  context: context,
                  initialDate: _selectedDate,
                  firstDate: DateTime.now(),
                  lastDate: DateTime.now().add(const Duration(days: 730)),
                  builder: (context, child) {
                    return Theme(
                      data: ThemeData.dark().copyWith(
                        colorScheme: const ColorScheme.dark(
                          primary: AppColors.primary,
                          onPrimary: Colors.black,
                          surface: AppColors.surface,
                          onSurface: AppColors.textPrimary,
                        ),
                      ),
                      child: child!,
                    );
                  },
                );
                if (picked != null && mounted) {
                  setState(() => _selectedDate = picked);
                }
              },
              icon: const Icon(
                Icons.calendar_today_outlined,
                color: AppColors.primary,
                size: 16,
              ),
              label: Text(
                DateFormat('EEE, d MMM yyyy').format(_selectedDate),
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              style: OutlinedButton.styleFrom(
                backgroundColor: AppColors.surfaceLighter,
                side: const BorderSide(color: AppColors.glassBorder),
                minimumSize: const Size(0, 48),
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 14,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            ),
            SizedBox(
              width: 190,
              child: TextField(
                key: const Key('step3-guest-count-input'),
                controller: _guestCountCtrl,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                onChanged: _onGuestInputChanged,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
                decoration: InputDecoration(
                  labelText: 'Guest Count',
                  hintText: 'e.g. 250',
                  hintStyle: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                  ),
                  labelStyle: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                  ),
                  suffixText: 'guests',
                  suffixStyle: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                  ),
                  filled: true,
                  fillColor: AppColors.surfaceLighter,
                  isDense: true,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 13,
                  ),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: AppColors.glassBorder),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: AppColors.glassBorder),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: BorderSide(
                      color: AppColors.primary.withValues(alpha: 0.7),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
        if (_step3Error != null) ...[
          const SizedBox(height: 10),
          _inlineError(_step3Error!),
        ],
        const SizedBox(height: 16),
        SliderTheme(
          data: SliderTheme.of(context).copyWith(
            activeTrackColor: AppColors.primary,
            inactiveTrackColor: AppColors.surfaceLighter,
            thumbColor: AppColors.primary,
            overlayColor: AppColors.primary.withValues(alpha: 0.14),
          ),
          child: Slider(
            key: const Key('step3-guest-slider'),
            value: sliderValue,
            min: _sliderMinGuests,
            max: _sliderMaxGuests,
            divisions: 99,
            onChanged: _onGuestSliderChanged,
          ),
        ),
        const SizedBox(height: 6),
        if (safeGuests > 0)
          Container(
            padding: const EdgeInsets.all(13),
            decoration: BoxDecoration(
              color: AppColors.surfaceLighter,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: AppColors.success.withValues(alpha: 0.35),
              ),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.shield_outlined,
                  color: AppColors.success,
                  size: 16,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Space Check ($safeGuests guests): about $estimatedAreaSqm m² floor area and ${(exitUnits * 0.5).toStringAsFixed(1)}m combined exit width. Final numbers are confirmed once a venue is selected.',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
            ),
          )
        else
          const Text(
            'Enter a guest count to see the space check.',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
      ],
    );
  }

  // ── Step 4: Budget Scope ──────────────────────────────────────────────────
  Widget _buildStep4Budget() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'What budget range should we plan for?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Pick a preset, choose Flexible / Request Quote, or type your own amount.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            height: 1.4,
          ),
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: kDefaultBudgetPresets.map((preset) {
            final selected =
                _customBudgetCtrl.text.trim().isEmpty &&
                preset == _selectedBudgetLabel;
            return ChoiceChip(
              key: preset == 'Flexible / Request Quote'
                  ? const Key('step4-flexible-budget-chip')
                  : null,
              label: Text(preset),
              selected: selected,
              onSelected: (_) {
                setState(() {
                  _selectedBudgetLabel = preset;
                  _customBudgetCtrl.clear();
                  _step4Error = null;
                });
              },
              selectedColor: AppColors.primary,
              backgroundColor: AppColors.surfaceLighter,
              side: BorderSide(
                color: selected ? AppColors.primary : AppColors.glassBorder,
              ),
              labelStyle: TextStyle(
                color: selected ? Colors.black : AppColors.textPrimary,
                fontWeight: FontWeight.w600,
                fontSize: 12.5,
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 16),
        _buildMinimalTextField(
          fieldKey: const Key('step4-custom-budget-input'),
          controller: _customBudgetCtrl,
          label: 'Or enter a custom budget',
          hint: 'e.g. ₹35 Lakhs or ₹1.4 Crore',
          onChanged: (_) => setState(() => _step4Error = null),
        ),
        if (_step4Error != null) ...[
          const SizedBox(height: 10),
          _inlineError(_step4Error!),
        ],
      ],
    );
  }

  // ── Step 5: Services & Vision ─────────────────────────────────────────────
  Widget _buildStep5ServicesAndVision() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Which services do you need?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Select everything that applies, or add your own requirement.',
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            height: 1.4,
          ),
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
              side: BorderSide(
                color: active ? AppColors.primary : AppColors.glassBorder,
              ),
              labelStyle: TextStyle(
                color: active ? Colors.black : AppColors.textPrimary,
                fontWeight: FontWeight.w500,
                fontSize: 12.5,
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: _buildMinimalTextField(
                fieldKey: const Key('step5-custom-service-input'),
                controller: _customServiceCtrl,
                label: 'Add a custom service',
                hint: 'e.g. Drone Light Show, Live Sufi Band, Valet Fleet',
                onSubmitted: (_) => _addCustomService(),
              ),
            ),
            const SizedBox(width: 10),
            OutlinedButton(
              key: const Key('step5-add-service-btn'),
              onPressed: _addCustomService,
              style: OutlinedButton.styleFrom(
                backgroundColor: AppColors.surfaceLighter,
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                minimumSize: const Size(0, 48),
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 15,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: const Text(
                'Add',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        _buildMinimalTextField(
          fieldKey: const Key('step5-vision-notes-input'),
          controller: _visionNotesCtrl,
          label: 'Anything else we should know? (Optional)',
          hint: 'Stage look, artist riders, or timing notes',
          maxLines: 2,
        ),
      ],
    );
  }

  Widget _buildCatalogTemplatesSection() {
    if (_eventTypes.isEmpty) {
      if (_catalogLoadFailed) {
        return const Text(
          "Event types couldn't be loaded. You can still choose \"Other / Custom Event\" and type your own.",
          style: TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            height: 1.4,
          ),
        );
      }
      return const SizedBox.shrink();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Packages by event type',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 4),
        const Text(
          'Start from a curated package or customize one in the planner.',
          style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: _eventTypes.map((event) {
            return InkWell(
              onTap: () =>
                  context.push('/planner/details/${event.eventTypeId}'),
              borderRadius: BorderRadius.circular(12),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.layers_outlined,
                      color: AppColors.primary,
                      size: 15,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '${event.name} packages',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    const SizedBox(width: 6),
                    const Icon(
                      Icons.arrow_forward_rounded,
                      color: AppColors.textSecondary,
                      size: 14,
                    ),
                  ],
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  // ─── Shared field widgets ─────────────────────────────────────────────────

  Widget _inlineError(String message) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Icon(
          Icons.error_outline_rounded,
          size: 15,
          color: AppColors.error,
        ),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            message,
            style: const TextStyle(color: AppColors.error, fontSize: 12.5),
          ),
        ),
      ],
    );
  }

  Widget _buildDropdownBox({
    Key? dropdownKey,
    required String label,
    required String? value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
    String hint = 'Select',
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 2),
          DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              key: dropdownKey,
              value: value,
              hint: Text(
                hint,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 13.5,
                ),
              ),
              isExpanded: true,
              isDense: true,
              dropdownColor: AppColors.surfaceLighter,
              icon: const Icon(
                Icons.keyboard_arrow_down_rounded,
                color: AppColors.textSecondary,
                size: 18,
              ),
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13.5,
                fontWeight: FontWeight.w500,
              ),
              items: items
                  .map(
                    (e) => DropdownMenuItem<String>(
                      value: e,
                      child: Text(e, overflow: TextOverflow.ellipsis),
                    ),
                  )
                  .toList(),
              onChanged: items.isEmpty ? null : onChanged,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMinimalTextField({
    Key? fieldKey,
    required TextEditingController controller,
    required String label,
    required String hint,
    ValueChanged<String>? onChanged,
    ValueChanged<String>? onSubmitted,
    int maxLines = 1,
  }) {
    return TextField(
      key: fieldKey,
      controller: controller,
      maxLines: maxLines,
      onChanged: onChanged,
      onSubmitted: onSubmitted,
      style: const TextStyle(color: AppColors.textPrimary, fontSize: 13.5),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(
          color: AppColors.textSecondary,
          fontSize: 12.5,
        ),
        hintText: hint,
        hintStyle: const TextStyle(
          color: AppColors.textSecondary,
          fontSize: 12.5,
        ),
        filled: true,
        fillColor: AppColors.surfaceLighter,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 14,
          vertical: 13,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.glassBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.glassBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(
            color: AppColors.primary.withValues(alpha: 0.7),
          ),
        ),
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
      onTap: () => setState(() {
        _spaceMode = mode;
        _step2Error = null;
      }),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primary.withValues(alpha: 0.08)
              : AppColors.surfaceLighter,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected
                ? AppColors.primary.withValues(alpha: 0.6)
                : AppColors.glassBorder,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              icon,
              color: selected ? AppColors.primary : AppColors.textSecondary,
              size: 20,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                      height: 1.35,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Icon(
              selected
                  ? Icons.radio_button_checked_rounded
                  : Icons.radio_button_off_rounded,
              size: 18,
              color: selected ? AppColors.primary : AppColors.textSecondary,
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
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Custom space details',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 10),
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
                backgroundColor: AppColors.surface,
                side: BorderSide(
                  color: selected ? AppColors.primary : AppColors.glassBorder,
                ),
                labelStyle: TextStyle(
                  color: selected ? Colors.black : AppColors.textPrimary,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: _buildDimInput(_customLengthCtrl, 'Length (ft)', '40'),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildDimInput(_customWidthCtrl, 'Width (ft)', '25'),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildDimInput(
                  _customHeightCtrl,
                  _customEnvironment == 'Outdoor'
                      ? 'Clearance (ft)'
                      : 'Roof Height (ft)',
                  _customEnvironment == 'Outdoor' ? 'Open Sky' : '12',
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          const Text(
            'Room shape',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Rectangle'),
                selected: _customRoomShape == 'rect',
                onSelected: (_) => setState(() => _customRoomShape = 'rect'),
                selectedColor: AppColors.primary,
                backgroundColor: AppColors.surface,
                labelStyle: TextStyle(
                  color: _customRoomShape == 'rect'
                      ? Colors.black
                      : AppColors.textPrimary,
                  fontSize: 12,
                ),
              ),
              ChoiceChip(
                label: const Text('L-shaped room'),
                selected: _customRoomShape == 'l_shape',
                onSelected: (_) => setState(() => _customRoomShape = 'l_shape'),
                selectedColor: AppColors.primary,
                backgroundColor: AppColors.surface,
                labelStyle: TextStyle(
                  color: _customRoomShape == 'l_shape'
                      ? Colors.black
                      : AppColors.textPrimary,
                  fontSize: 12,
                ),
              ),
            ],
          ),
          if (_customRoomShape == 'l_shape') ...[
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: _buildDimInput(
                    _customNotchWidthCtrl,
                    'Notch width (ft)',
                    'e.g. 10',
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _buildDimInput(
                    _customNotchDepthCtrl,
                    'Notch depth (ft)',
                    'e.g. 12',
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            const Text(
              'The notch is cut from one corner. Keep at least 10 ft free in both directions.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.5,
                height: 1.35,
              ),
            ),
          ],
          const SizedBox(height: 16),
          const Text(
            'Room photos / floorplan (2-4 photos recommended, up to 5)',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Enter length, width and height first. Photos help prepare the draft room estimate; you review and confirm all measurements before the plan is saved.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.5,
              height: 1.35,
            ),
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
                icon: const Icon(
                  Icons.add_a_photo_outlined,
                  color: AppColors.primary,
                  size: 16,
                ),
                label: const Text(
                  'Upload photos',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                style: OutlinedButton.styleFrom(
                  backgroundColor: AppColors.surface,
                  side: const BorderSide(color: AppColors.glassBorder),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 11,
                  ),
                ),
              ),
              SizedBox(
                width: 240,
                child: TextField(
                  controller: _customPhotoUrlCtrl,
                  keyboardType: TextInputType.url,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.5,
                  ),
                  decoration: InputDecoration(
                    hintText: 'Or paste a photo URL',
                    hintStyle: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                    ),
                    isDense: true,
                    filled: true,
                    fillColor: AppColors.surface,
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 10,
                    ),
                    suffixIcon: IconButton(
                      tooltip: 'Add photo URL',
                      icon: const Icon(
                        Icons.add_circle_outline,
                        color: AppColors.primary,
                        size: 18,
                      ),
                      onPressed: () {
                        final u = _customPhotoUrlCtrl.text.trim();
                        if (u.isEmpty) return;
                        final uri = Uri.tryParse(u);
                        final validScheme =
                            uri != null &&
                            (uri.scheme == 'http' || uri.scheme == 'https');
                        if (!validScheme || uri.host.isEmpty) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text(
                                'Enter a full image link starting with http:// or https://.',
                              ),
                            ),
                          );
                          return;
                        }
                        setState(() {
                          _customPhotoUrls.add(u);
                          _customPhotoUrlCtrl.clear();
                        });
                      },
                    ),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(10),
                      borderSide: const BorderSide(
                        color: AppColors.glassBorder,
                      ),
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
                    avatar: const Icon(
                      Icons.image_outlined,
                      color: AppColors.primary,
                      size: 16,
                    ),
                    label: Text(
                      entry.value.name,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 11,
                      ),
                    ),
                    deleteIcon: const Icon(
                      Icons.close,
                      size: 14,
                      color: AppColors.textSecondary,
                    ),
                    onDeleted: () =>
                        setState(() => _customPhotos.removeAt(entry.key)),
                    backgroundColor: AppColors.surface,
                    side: const BorderSide(color: AppColors.glassBorder),
                  );
                }),
                ..._customPhotoUrls.asMap().entries.map((entry) {
                  return Chip(
                    avatar: const Icon(
                      Icons.link,
                      color: AppColors.primary,
                      size: 16,
                    ),
                    label: Text(
                      entry.value.length > 26
                          ? '${entry.value.substring(0, 26)}...'
                          : entry.value,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 11,
                      ),
                    ),
                    deleteIcon: const Icon(
                      Icons.close,
                      size: 14,
                      color: AppColors.textSecondary,
                    ),
                    onDeleted: () =>
                        setState(() => _customPhotoUrls.removeAt(entry.key)),
                    backgroundColor: AppColors.surface,
                    side: const BorderSide(color: AppColors.glassBorder),
                  );
                }),
              ],
            ),
          ],
          const SizedBox(height: 12),
          _buildMinimalTextField(
            controller: _customNotesCtrl,
            label: 'Access, pillars, or power notes (optional)',
            hint: 'e.g. 2nd floor terrace, 8ft door width, 3-phase power',
          ),
        ],
      ),
    );
  }

  Widget _buildDimInput(TextEditingController ctrl, String label, String hint) {
    return TextField(
      controller: ctrl,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      style: const TextStyle(
        color: AppColors.textPrimary,
        fontSize: 13,
        fontWeight: FontWeight.w500,
      ),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(
          color: AppColors.textSecondary,
          fontSize: 11.5,
        ),
        hintText: hint,
        hintStyle: const TextStyle(
          color: AppColors.textSecondary,
          fontSize: 12,
        ),
        isDense: true,
        filled: true,
        fillColor: AppColors.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 10,
          vertical: 11,
        ),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.glassBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(
            color: AppColors.primary.withValues(alpha: 0.7),
          ),
        ),
      ),
    );
  }
}
