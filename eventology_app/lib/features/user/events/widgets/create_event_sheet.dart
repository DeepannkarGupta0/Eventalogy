import 'package:flutter/material.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:intl/intl.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/events_model.dart';
import '../../../../services/auth_state_notifier.dart';
import '../../../../services/firestore/events_repository.dart';

class CreateEventSheet extends StatefulWidget {
  final String? initialEventType;
  final String? initialCity;
  final DateTime? initialDate;
  final int? initialGuestCount;

  const CreateEventSheet({
    super.key,
    this.initialEventType,
    this.initialCity,
    this.initialDate,
    this.initialGuestCount,
  });

  static Future<String?> show(
    BuildContext context, {
    String? initialEventType,
    String? initialCity,
    DateTime? initialDate,
    int? initialGuestCount,
  }) {
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => CreateEventSheet(
        initialEventType: initialEventType,
        initialCity: initialCity,
        initialDate: initialDate,
        initialGuestCount: initialGuestCount,
      ),
    );
  }

  @override
  State<CreateEventSheet> createState() => _CreateEventSheetState();
}

class _CreateEventSheetState extends State<CreateEventSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _titleController;
  late final TextEditingController _guestsController;
  final _budgetController = TextEditingController();

  String? _selectedEventType;
  String? _selectedCity;
  late DateTime _selectedDate;
  bool _isSubmitting = false;

  // Nothing is preselected; the organiser chooses the services they need.
  final Map<String, bool> _selectedServices = {
    'Venue & Banquet': false,
    'Stage & Pro Audio': false,
    'Intelligent Lighting': false,
    'Floral & Staging Decor': false,
    'Corporate Catering': false,
    'Photography & Film': false,
  };

  final List<String> _eventTypes = const [
    'Corporate Summit',
    'Executive Offsite',
    'Product Launch',
    'Conference',
    'Reception Gala',
    'Wedding',
    'Concert & Festival',
    'Exhibition & Trade Fair',
  ];

  final List<String> _cities = const [
    'Raipur',
    'Mumbai',
    'Delhi-NCR',
    'Bengaluru',
    'Jaipur',
  ];

  @override
  void initState() {
    super.initState();
    _selectedEventType =
        (widget.initialEventType != null &&
            _eventTypes.contains(widget.initialEventType))
        ? widget.initialEventType
        : null;
    _selectedCity =
        (widget.initialCity != null && _cities.contains(widget.initialCity))
        ? widget.initialCity
        : null;
    _selectedDate =
        widget.initialDate ?? DateTime.now().add(const Duration(days: 30));
    _guestsController = TextEditingController(
      text: widget.initialGuestCount != null
          ? '${widget.initialGuestCount}'
          : '',
    );
    _titleController = TextEditingController();
  }

  @override
  void dispose() {
    _titleController.dispose();
    _guestsController.dispose();
    _budgetController.dispose();
    super.dispose();
  }

  Future<void> _selectDate() async {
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

    if (picked != null) {
      setState(() => _selectedDate = picked);
    }
  }

  Future<void> _handleCreate() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedEventType == null || _selectedCity == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Choose an event type and city first.'),
          backgroundColor: AppColors.error,
        ),
      );
      return;
    }

    setState(() => _isSubmitting = true);

    try {
      final user = authStateNotifier.user ?? FirebaseAuth.instance.currentUser;
      if (user == null) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Please sign in to create and save an event brief.',
              ),
              backgroundColor: AppColors.error,
            ),
          );
        }
        return;
      }
      final userId = user.uid;
      final guestCount = int.parse(_guestsController.text.trim());
      final budget = double.parse(
        _budgetController.text.trim().replaceAll(',', ''),
      );
      final eventType = _selectedEventType!;
      final city = _selectedCity!;
      final eventId =
          'ev-studio-${DateTime.now().millisecondsSinceEpoch.toString().substring(5)}';

      final newEvent = EventModel(
        eventId: eventId,
        customerId: userId,
        eventTypeId: eventType.toLowerCase().replaceAll(' ', '_'),
        title: _titleController.text.trim(),
        eventDate: Timestamp.fromDate(_selectedDate),
        guestCount: guestCount,
        budget: budget,
        locationId: city.toLowerCase(),
        status: 'draft',
        requirements: {
          'city': city,
          'eventType': eventType,
          'targetBudget': budget,
          'guestCount': guestCount,
          'requiredServices': _selectedServices.entries
              .where((e) => e.value)
              .map((e) => e.key)
              .toList(),
          'createdAt': DateTime.now().toIso8601String(),
        },
        createdAt: Timestamp.now(),
      );

      final createdId = await EventsRepository.create(newEvent);

      if (mounted) {
        Navigator.of(context).pop(createdId);
        context.push('/my-events/$createdId');
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              "Couldn't save this event. Check your connection and try again.",
            ),
            backgroundColor: AppColors.error,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final dateFormat = DateFormat('EEE, d MMM yyyy');

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 600),
        child: Container(
          padding: EdgeInsets.only(
            top: 20,
            left: 24,
            right: 24,
            bottom: MediaQuery.of(context).viewInsets.bottom + 24,
          ),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
            border: Border(
              top: BorderSide(color: AppColors.glassBorder, width: 1),
            ),
          ),
          child: SingleChildScrollView(
            child: Form(
              key: _formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 36,
                      height: 4,
                      decoration: BoxDecoration(
                        color: AppColors.glassBorder,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'New Event Brief',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Set initial production specifications and target budget.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 13,
                    ),
                  ),
                  const SizedBox(height: 20),

                  const Text(
                    'Event Name',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 6),
                  TextFormField(
                    controller: _titleController,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 14,
                    ),
                    decoration: _inputDecoration(),
                    validator: (v) => (v == null || v.trim().isEmpty)
                        ? 'Please enter an event name'
                        : null,
                  ),
                  const SizedBox(height: 16),

                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Event Type',
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 6),
                            _dropdownBox<String>(
                              value: _selectedEventType,
                              items: _eventTypes,
                              onChanged: (val) =>
                                  setState(() => _selectedEventType = val),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'City',
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 6),
                            _dropdownBox<String>(
                              value: _selectedCity,
                              items: _cities,
                              onChanged: (val) =>
                                  setState(() => _selectedCity = val),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),

                  const Text(
                    'Target Date',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 6),
                  InkWell(
                    onTap: _selectDate,
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceLighter,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              const Icon(
                                Icons.calendar_today_outlined,
                                color: AppColors.textSecondary,
                                size: 15,
                              ),
                              const SizedBox(width: 10),
                              Text(
                                dateFormat.format(_selectedDate),
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ],
                          ),
                          const Text(
                            'Change',
                            style: TextStyle(
                              color: AppColors.primary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Expected Guests',
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _guestsController,
                              keyboardType: TextInputType.number,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 14,
                              ),
                              decoration: _inputDecoration(hintText: '250'),
                              validator: (v) =>
                                  (int.tryParse(v ?? '') == null ||
                                      int.parse(v!) <= 0)
                                  ? 'Enter guests'
                                  : null,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Budget Target (₹)',
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _budgetController,
                              keyboardType: TextInputType.number,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 14,
                              ),
                              decoration: _inputDecoration(hintText: '1500000'),
                              validator: (v) {
                                final budget = double.tryParse(
                                  (v ?? '').replaceAll(',', ''),
                                );
                                if (budget == null || budget <= 0) {
                                  return 'Enter budget';
                                }
                                return null;
                              },
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),

                  const Text(
                    'Production Scope',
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
                    children: _selectedServices.keys.map((service) {
                      final isSelected = _selectedServices[service] == true;
                      return FilterChip(
                        label: Text(
                          service,
                          style: TextStyle(
                            color: isSelected
                                ? Colors.black
                                : AppColors.textSecondary,
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        selected: isSelected,
                        onSelected: (val) =>
                            setState(() => _selectedServices[service] = val),
                        backgroundColor: AppColors.surfaceLighter,
                        selectedColor: AppColors.primary,
                        checkmarkColor: Colors.black,
                        showCheckmark: false,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                          side: BorderSide(
                            color: isSelected
                                ? AppColors.primary
                                : AppColors.glassBorder,
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 24),

                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => Navigator.of(context).pop(),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(
                              color: AppColors.glassBorder,
                            ),
                            foregroundColor: AppColors.textSecondary,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                          child: const Text('Cancel'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        flex: 2,
                        child: ElevatedButton(
                          onPressed: _isSubmitting ? null : _handleCreate,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.primary,
                            foregroundColor: Colors.black,
                            elevation: 0,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                          child: _isSubmitting
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.black,
                                  ),
                                )
                              : const Text(
                                  'Open Event Workspace',
                                  style: TextStyle(
                                    fontWeight: FontWeight.w600,
                                    fontSize: 14,
                                  ),
                                ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  InputDecoration _inputDecoration({String? hintText}) {
    return InputDecoration(
      filled: true,
      fillColor: AppColors.surfaceLighter,
      hintText: hintText,
      hintStyle: const TextStyle(color: AppColors.textSecondary),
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
        borderSide: const BorderSide(color: AppColors.primary, width: 1.5),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
    );
  }

  Widget _dropdownBox<T>({
    required T? value,
    required List<T> items,
    required ValueChanged<T> onChanged,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<T>(
          value: value,
          hint: const Text(
            'Select',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 13.5),
          ),
          dropdownColor: AppColors.surfaceLighter,
          isExpanded: true,
          icon: const Icon(
            Icons.keyboard_arrow_down,
            color: AppColors.textSecondary,
            size: 18,
          ),
          style: const TextStyle(color: AppColors.textPrimary, fontSize: 13.5),
          items: items
              .map(
                (item) => DropdownMenuItem<T>(
                  value: item,
                  child: Text('$item', overflow: TextOverflow.ellipsis),
                ),
              )
              .toList(),
          onChanged: (val) {
            if (val != null) onChanged(val);
          },
        ),
      ),
    );
  }
}
