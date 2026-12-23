import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:eventology_app/features/user/planner/india_locations_catalog.dart';
import 'package:eventology_app/features/user/planner/user_planner_view.dart';
import 'package:eventology_app/models/event_type_model.dart';
import 'package:eventology_app/models/location_model.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  group('5-Step AI Production Planner', () {
    testWidgets(
      'End-to-end custom event type, cascading State->City dropdown + custom city, custom guest count, custom budget, and custom service',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(1280, 960));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        Map<String, dynamic>? launchedPayload;

        final firestoreEventTypes = [
          EventTypeModel(
            eventTypeId: 'et_hackathon',
            name: 'Tech Demo Day',
            active: true,
            createdAt: Timestamp.now(),
          ),
        ];

        final firestoreLocations = [
          const LocationModel(
            locationId: 'loc_1',
            country: 'India',
            state: 'Rajasthan',
            city: 'Bikaner',
            area: 'Lalgarh',
            pincode: '334001',
            latitude: 28.0229,
            longitude: 73.3119,
          ),
        ];

        await tester.pumpWidget(
          MaterialApp(
            home: UserPlannerView(
              eventTypesStream: Stream.value(firestoreEventTypes),
              locationsStream: Stream.value(firestoreLocations),
              onLaunchPlan: (payload) => launchedPayload = payload,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // ── Step 1: Event Type Dropdown + Custom Event Type + Optional Title ──
        final eventDropdown = find.byKey(
          const Key('step1-event-type-dropdown'),
        );
        expect(eventDropdown, findsOneWidget);
        await tester.tap(eventDropdown);
        await tester.pumpAndSettle();

        // Firestore event type should be merged into dropdown
        expect(find.text('Tech Demo Day').last, findsOneWidget);
        expect(find.text(kOtherCustomEventOption).last, findsOneWidget);

        await tester.tap(find.text(kOtherCustomEventOption).last);
        await tester.pumpAndSettle();

        final customEventField = find.byKey(
          const Key('step1-custom-event-input'),
        );
        expect(customEventField, findsOneWidget);
        await tester.enterText(customEventField, 'Product Launch Afterparty');

        await tester.enterText(
          find.byKey(const Key('step1-event-title-input')),
          'Nova Launch Night',
        );

        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        // ── Step 2: Cascading State -> City Dropdowns + Custom City + Venue Style ──
        expect(find.text('All States'), findsNothing);
        expect(find.byKey(const Key('step2-country-dropdown')), findsOneWidget);
        expect(find.byKey(const Key('step2-state-dropdown')), findsOneWidget);
        expect(find.byKey(const Key('step2-city-dropdown')), findsOneWidget);

        // Pick Country: India first
        await tester.tap(find.byKey(const Key('step2-country-dropdown')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('India').last);
        await tester.pumpAndSettle();

        // Pick State: Rajasthan (scroll inside the open dropdown list if needed)
        await tester.tap(find.byKey(const Key('step2-state-dropdown')));
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(
          find.text('Rajasthan'),
          200,
          scrollable: find.byType(Scrollable).last,
        );
        await tester.tap(find.text('Rajasthan').last);
        await tester.pumpAndSettle();

        // Open City dropdown: must contain Rajasthan cities (including Firestore Bikaner)
        // and MUST NOT contain cities from other states like Mumbai.
        await tester.tap(find.byKey(const Key('step2-city-dropdown')));
        await tester.pumpAndSettle();
        expect(find.text('Jaipur').last, findsOneWidget);
        expect(find.text('Udaipur').last, findsOneWidget);
        expect(find.text('Bikaner').last, findsOneWidget);
        expect(find.text('Mumbai'), findsNothing);

        // Select "Other / Custom City"
        await tester.tap(find.text(kOtherCustomCityOption).last);
        await tester.pumpAndSettle();

        final customCityField = find.byKey(
          const Key('step2-custom-city-input'),
        );
        expect(customCityField, findsOneWidget);
        await tester.enterText(customCityField, 'Mount Abu');

        await tester.enterText(
          find.byKey(const Key('step2-area-input')),
          'Nakki Lake',
        );

        // Venue Style dropdown + "Other / Custom Style"
        await tapVisible(
          tester,
          find.byKey(const Key('step2-venue-style-dropdown')),
        );
        await tester.tap(find.text(kOtherCustomVenueStyleOption).last);
        await tester.pumpAndSettle();

        final customVenueField = find.byKey(
          const Key('step2-custom-venue-style-input'),
        );
        await tester.ensureVisible(customVenueField);
        await tester.enterText(customVenueField, 'Hilltop Glass Pavilion');

        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        // ── Step 3: Date & Scale (Bidirectional Custom Guest Count + NBC Check) ──
        final guestInput = find.byKey(const Key('step3-guest-count-input'));
        expect(guestInput, findsOneWidget);

        await tester.enterText(guestInput, '30');
        await tester.pumpAndSettle();
        expect(find.textContaining('Space Check (30 guests)'), findsOneWidget);

        await tester.enterText(guestInput, '5000');
        await tester.pumpAndSettle();
        expect(
          find.textContaining('Space Check (5000 guests)'),
          findsOneWidget,
        );

        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        // ── Step 4: Budget Scope (Flexible + Custom Budget) ───────────────────
        final flexibleChip = find.byKey(
          const Key('step4-flexible-budget-chip'),
        );
        expect(flexibleChip, findsOneWidget);
        await tester.tap(flexibleChip);
        await tester.pumpAndSettle();

        await tester.enterText(
          find.byKey(const Key('step4-custom-budget-input')),
          '₹42 Lakhs',
        );
        await tester.pumpAndSettle();

        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        // ── Step 5: Services & Vision (+ Add Custom Service) ──────────────────
        await tester.enterText(
          find.byKey(const Key('step5-custom-service-input')),
          'Drone Light Show',
        );
        await tester.tap(find.byKey(const Key('step5-add-service-btn')));
        await tester.pumpAndSettle();

        expect(find.text('Drone Light Show'), findsOneWidget);

        await tester.enterText(
          find.byKey(const Key('step5-vision-notes-input')),
          'Minimalist champagne lighting & acoustic sunset set',
        );

        await tapVisible(tester, find.byKey(const Key('planner-launch-btn')));

        expect(launchedPayload, isNotNull);
        final reqs =
            launchedPayload!['initialRequirements'] as Map<String, dynamic>;
        expect(reqs['eventType'], 'Product Launch Afterparty');
        expect(reqs['eventTitle'], 'Nova Launch Night');
        expect(reqs['country'], 'India');
        expect(reqs['state'], 'Rajasthan');
        expect(reqs['city'], 'Mount Abu');
        expect(reqs['location'], 'Mount Abu');
        expect(reqs['area'], 'Nakki Lake');
        expect(reqs['venueStyle'], 'Hilltop Glass Pavilion');
        expect(reqs['guestCount'], 5000);
        expect(reqs['budgetStr'], '₹42 Lakhs');
        expect(
          (reqs['preferences'] as List).contains('Drone Light Show'),
          isTrue,
        );
      },
    );

    testWidgets(
      'Step 4 Flexible / Request Quote selection flows into launch payload when custom budget is empty',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(1280, 960));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        Map<String, dynamic>? launchedPayload;

        await tester.pumpWidget(
          MaterialApp(
            home: UserPlannerView(
              eventTypesStream: Stream.value(const []),
              locationsStream: Stream.value(const []),
              onLaunchPlan: (payload) => launchedPayload = payload,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Complete the required steps before choosing a budget
        await tester.tap(find.byKey(const Key('step1-event-type-dropdown')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Wedding').last);
        await tester.pumpAndSettle();
        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        await tester.tap(find.byKey(const Key('step2-country-dropdown')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('India').last);
        await tester.pumpAndSettle();
        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        await tester.enterText(
          find.byKey(const Key('step3-guest-count-input')),
          '100',
        );
        await tester.pumpAndSettle();
        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        await tester.tap(find.byKey(const Key('step4-flexible-budget-chip')));
        await tester.pumpAndSettle();

        await tapVisible(tester, find.byKey(const Key('planner-next-btn')));

        await tapVisible(tester, find.byKey(const Key('planner-launch-btn')));

        expect(launchedPayload, isNotNull);
        final reqs =
            launchedPayload!['initialRequirements'] as Map<String, dynamic>;
        expect(reqs['budgetStr'], 'Flexible / Request Quote');
      },
    );
  });
}
