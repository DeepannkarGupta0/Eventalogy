import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:eventology_app/core/routing/app_router.dart';
import 'package:eventology_app/features/auth/auth_provider_buttons.dart';

void main() {
  group('Compulsory sign-in route guard', () {
    test('unauthenticated users are sent to login from every app screen', () {
      for (final route in [
        '/',
        '/home',
        '/venues',
        '/venues/v1',
        '/vendors',
        '/vendors/v1',
        '/planner',
        '/planner/wedding',
        '/ai-chat',
        '/design-studio',
        '/shortlist',
        '/plan-approvals',
        '/my-enquiries',
        '/my-bookings',
        '/shared-plan/token123',
        '/become-vendor',
        '/admin',
        '/vendor',
      ]) {
        expect(
          routeGuard(
            location: route,
            isLoading: false,
            isLoggedIn: false,
            role: 'unauthorized',
            isPartner: false,
          ),
          '/login',
          reason: 'route $route must require sign-in',
        );
      }
    });

    test('only login and signup are reachable without an account', () {
      for (final route in ['/login', '/signup']) {
        expect(
          routeGuard(
            location: route,
            isLoading: false,
            isLoggedIn: false,
            role: 'unauthorized',
            isPartner: false,
          ),
          isNull,
        );
      }
    });

    test('signed-in customer is redirected away from auth pages and admin/vendor areas', () {
      expect(
        routeGuard(
          location: '/login',
          isLoading: false,
          isLoggedIn: true,
          role: 'user',
          isPartner: false,
        ),
        '/home',
      );
      expect(
        routeGuard(
          location: '/venues',
          isLoading: false,
          isLoggedIn: true,
          role: 'user',
          isPartner: false,
        ),
        isNull,
      );
      expect(
        routeGuard(
          location: '/admin',
          isLoading: false,
          isLoggedIn: true,
          role: 'user',
          isPartner: false,
        ),
        '/home',
      );
      expect(
        routeGuard(
          location: '/vendor',
          isLoading: false,
          isLoggedIn: true,
          role: 'user',
          isPartner: false,
        ),
        '/become-vendor',
      );
      expect(
        routeGuard(
          location: '/shared-plan/token123',
          isLoading: false,
          isLoggedIn: true,
          role: 'user',
          isPartner: false,
        ),
        isNull,
      );
    });

    test('vendor accounts are redirected to the Partner app in the customer build', () {
      expect(
        routeGuard(
          location: '/vendor',
          isLoading: false,
          isLoggedIn: true,
          role: 'vendor',
          isPartner: false,
        ),
        '/partner-required',
      );
      expect(
        routeGuard(
          location: '/partner-required',
          isLoading: false,
          isLoggedIn: true,
          role: 'vendor',
          isPartner: false,
        ),
        isNull,
      );
    });

    test('partner build is vendor-only and also requires sign-in', () {
      expect(
        routeGuard(
          location: '/login',
          isLoading: false,
          isLoggedIn: false,
          role: 'unauthorized',
          isPartner: true,
        ),
        isNull,
      );
      expect(
        routeGuard(
          location: '/vendor',
          isLoading: false,
          isLoggedIn: false,
          role: 'unauthorized',
          isPartner: true,
        ),
        '/login',
      );
      expect(
        routeGuard(
          location: '/vendor',
          isLoading: false,
          isLoggedIn: true,
          role: 'vendor',
          isPartner: true,
        ),
        isNull,
      );
      expect(
        routeGuard(
          location: '/home',
          isLoading: false,
          isLoggedIn: true,
          role: 'vendor',
          isPartner: true,
        ),
        '/vendor',
      );
      expect(
        routeGuard(
          location: '/home',
          isLoading: false,
          isLoggedIn: true,
          role: 'user',
          isPartner: true,
        ),
        '/partner-required',
      );
    });

    test('auth pages are allowed only through /login or /signup', () {
      expect(
        routeGuard(
          location: '/venues',
          isLoading: false,
          isLoggedIn: false,
          role: 'unauthorized',
          isPartner: false,
        ),
        '/login',
      );
      expect(
        routeGuard(
          location: '/login',
          isLoading: true,
          isLoggedIn: false,
          role: 'unauthorized',
          isPartner: false,
        ),
        isNull,
      );
    });
  });

  group('No guest sign-in option', () {
    testWidgets('auth provider buttons do not show Continue as Guest', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: AuthProviderButtons(
              isBusy: false,
              onBusyChanged: (_) {},
            ),
          ),
        ),
      );
      await tester.pump();
      expect(find.text('Continue as Guest'), findsNothing);
      expect(find.textContaining('Guest'), findsNothing);
    });
  });
}
