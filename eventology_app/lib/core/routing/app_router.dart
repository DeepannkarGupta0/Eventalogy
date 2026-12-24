import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/login_screen.dart';
import '../../features/user/shell/user_shell_screen.dart';
import '../../features/user/home/user_home_view.dart';
import '../../features/user/planner/user_planner_view.dart';
import '../../features/user/planner/event_planner_screen.dart';
import '../../features/user/profile/user_profile_view.dart';
import '../../features/user/events/screens/my_events_screen.dart';
import '../../features/user/events/screens/event_detail_screen.dart';
import '../../features/user/enquiries/screens/customer_enquiries_screen.dart';
import '../../features/user/profile/shortlist_screen.dart';
import '../../features/user/ai/my_plan_approvals_screen.dart';
import '../../features/user/catalog/screens/vendor_listing_screen.dart';
import '../../features/user/catalog/screens/venue_listing_screen.dart';
import '../../features/user/catalog/screens/vendor_detail_screen.dart';
import '../../features/user/catalog/screens/venue_detail_screen.dart';
import '../../features/admin/admin_dashboard_screen.dart';
import '../../features/vendor/shell/vendor_shell_screen.dart';
import '../../features/vendor/dashboard/vendor_dashboard_view.dart';
import '../../features/vendor/enquiries/vendor_enquiries_view.dart';
import '../../features/vendor/bookings/vendor_bookings_view.dart';
import '../../features/vendor/settlements/vendor_settlements_ledger_view.dart';
import '../../features/vendor/profile/vendor_profile_view.dart';
import '../../features/vendor/availability/vendor_availability_view.dart';
import '../../features/vendor/gear/vendor_gear_view.dart';
import '../../features/auth/signup_screen.dart';
import '../../features/auth/partner_required_screen.dart';
import '../../services/auth_state_notifier.dart';
import '../../core/config/app_variant.dart';
import '../../services/analytics_service.dart';
import '../../features/user/whatsapp/whatsapp_link_screen.dart';
import '../../features/user/profile/become_vendor_screen.dart';

import '../../features/user/bookings/screens/customer_bookings_screen.dart';
import '../../features/user/bookings/screens/booking_checkout_screen.dart';
import '../../features/user/procurement/screens/event_procurement_screen.dart';
import '../../features/user/operations/screens/live_run_of_show_screen.dart';
import '../../features/user/operations/screens/live_ros_picker_screen.dart';
import '../../features/user/operations/screens/crew_station_screen.dart';
import '../../features/vendor/rfq/vendor_rfq_inbox_view.dart';
import '../../features/auth/splash_screen.dart';
import '../../features/user/ai/screens/ai_workspace_screen.dart';
import '../../features/user/design/design_studio_screen.dart';
import '../../features/user/design/screens/shared_design_plan_screen.dart';

class LoadingScreen extends StatelessWidget {
  const LoadingScreen({super.key});
  @override
  Widget build(BuildContext context) {
    return const Scaffold(body: Center(child: CircularProgressIndicator()));
  }
}

/// Central route guard. Sign-in is compulsory for every app screen except
/// `/login` and `/signup`.
String? routeGuard({
  required String location,
  required bool isLoading,
  required bool isLoggedIn,
  required String role,
  required bool isPartner,
}) {
  if (isLoading) {
    final loadingAllowed =
        location == '/loading' || location == '/login' || location == '/signup';
    return loadingAllowed ? null : '/loading';
  }

  final isAuthPage = location == '/login' || location == '/signup';

  // Partner app = vendors and venues only.
  if (isPartner) {
    if (!isLoggedIn) return isAuthPage ? null : '/login';
    if (role != 'vendor') {
      return location == '/partner-required' ? null : '/partner-required';
    }
    return location.startsWith('/vendor') ? null : '/vendor';
  }

  // Customer app = clients and admins only. Vendors use the Partner app.
  if (isLoggedIn && role == 'vendor') {
    return location == '/partner-required' ? null : '/partner-required';
  }

  // Compulsory sign-in: nothing else is reachable without an account.
  if (!isLoggedIn) {
    return isAuthPage ? null : '/login';
  }

  if (isAuthPage || location == '/loading') {
    return role == 'admin' ? '/admin' : '/home';
  }

  // Shared plan links stay accessible for signed-in users of any role.
  if (location.startsWith('/shared-plan/')) return null;

  if (role == 'admin') {
    return location.startsWith('/admin') ? null : '/admin';
  }
  if (location.startsWith('/admin')) return '/home';
  if (location.startsWith('/vendor')) return '/become-vendor';

  return null;
}

final appRouter = GoRouter(
  initialLocation: '/',
  refreshListenable: authStateNotifier,
  redirect: (context, state) {
    // First-party analytics screen view (no-op until consent is granted).
    AnalyticsService.instance.logScreen(state.uri.path);
    // Mobile splash screen is shown at root while auth state initializes.
    if (state.matchedLocation == '/' && !kIsWeb) {
      return null;
    }
    return routeGuard(
      location: state.matchedLocation,
      isLoading: authStateNotifier.isLoading,
      isLoggedIn: authStateNotifier.isAuthenticated,
      role: authStateNotifier.role,
      isPartner: AppVariant.isPartner,
    );
  },
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) {
        final sharedToken =
            state.uri.queryParameters['sharedPlan']?.trim() ?? '';
        if (kIsWeb && sharedToken.isNotEmpty) {
          return SharedDesignPlanScreen(token: sharedToken);
        }
        return kIsWeb
            ? const UserHomeView(showFloatingChat: true)
            : const SplashScreen();
      },
    ),
    GoRoute(
      path: '/shared-plan/:token',
      builder: (context, state) =>
          SharedDesignPlanScreen(token: state.pathParameters['token'] ?? ''),
    ),
    GoRoute(
      path: '/loading',
      builder: (context, state) => const LoadingScreen(),
    ),
    GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
    GoRoute(path: '/signup', builder: (context, state) => const SignupScreen()),
    GoRoute(
      path: '/partner-required',
      builder: (context, state) => const PartnerRequiredScreen(),
    ),
    GoRoute(
      path: '/admin',
      builder: (context, state) => const AdminDashboardScreen(),
    ),
    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) {
        return VendorShellScreen(navigationShell: navigationShell);
      },
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/vendor',
              builder: (context, state) => const VendorDashboardView(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/vendor/enquiries',
              builder: (context, state) => const VendorEnquiriesView(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/vendor/bookings',
              builder: (context, state) => const VendorBookingsView(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/vendor/settlements',
              builder: (context, state) => const VendorSettlementsLedgerView(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/vendor/profile',
              builder: (context, state) => const VendorProfileView(),
            ),
          ],
        ),
      ],
    ),
    GoRoute(
      path: '/vendor/availability',
      builder: (context, state) => const VendorAvailabilityView(),
    ),
    GoRoute(
      path: '/vendor/gear',
      builder: (context, state) => const VendorGearView(),
    ),
    GoRoute(
      path: '/vendor/rfqs',
      builder: (context, state) {
        final vendorId = state.uri.queryParameters['vendorId'];
        final vendorName = state.uri.queryParameters['vendorName'];
        return VendorRfqInboxView(vendorId: vendorId, vendorName: vendorName);
      },
    ),
    GoRoute(
      path: '/ai-chat',
      builder: (context, state) {
        final extra = state.extra as Map<String, dynamic>?;
        final rawReqs = extra?['initialRequirements'];
        return AiWorkspaceScreen(
          initialMessage: extra?['initialMessage'] as String?,
          conversationId:
              extra?['conversationId'] as String? ??
              state.uri.queryParameters['conversationId'],
          eventId:
              extra?['eventId'] as String? ??
              state.uri.queryParameters['eventId'],
          initialRequirements: rawReqs is Map
              ? Map<String, dynamic>.from(rawReqs)
              : null,
          autoOpenChat: extra?['autoOpenChat'] == true,
        );
      },
    ),
    GoRoute(
      path: '/design-studio',
      builder: (context, state) => DesignStudioScreen(
        initialDesignId: state.uri.queryParameters['designId'],
      ),
    ),
    GoRoute(
      path: '/my-events',
      builder: (context, state) => const MyEventsScreen(),
    ),
    GoRoute(
      path: '/my-events/:id',
      builder: (context, state) =>
          EventDetailScreen(eventId: state.pathParameters['id']!),
    ),
    GoRoute(
      path: '/procurement/:workflowId',
      builder: (context, state) {
        final workflowId = state.pathParameters['workflowId']!;
        final extra = state.extra as Map<String, dynamic>?;
        return EventProcurementScreen(
          workflowId: workflowId,
          eventName: extra?['eventName'] as String?,
          rfqBatchId: extra?['rfqBatchId'] as String?,
        );
      },
    ),
    GoRoute(
      path: '/operations/live-ros',
      builder: (context, state) {
        final extra = state.extra as Map<String, dynamic>?;
        final eventId = extra?['eventId'] as String?;
        final eventTitle = extra?['eventTitle'] as String?;
        if (eventId == null ||
            eventId.isEmpty ||
            eventId == 'live-event-current') {
          return const LiveRunOfShowPickerScreen();
        }
        return LiveRunOfShowScreen(eventId: eventId, eventTitle: eventTitle);
      },
    ),
    GoRoute(
      path: '/operations/session/:eventId/station/:stationId',
      builder: (context, state) {
        final eventId = state.pathParameters['eventId'] ?? 'live-event-current';
        final stationId = state.pathParameters['stationId'] ?? 'foh_audio';
        final extra = state.extra as Map<String, dynamic>?;
        final eventTitle = extra?['eventTitle'] as String?;
        return CrewStationScreen(
          eventId: eventId,
          initialStationId: stationId,
          eventTitle: eventTitle,
        );
      },
    ),
    GoRoute(
      path: '/my-enquiries',
      builder: (context, state) => const CustomerEnquiriesScreen(),
    ),
    GoRoute(
      path: '/shortlist',
      builder: (context, state) => const ShortlistScreen(),
    ),
    GoRoute(
      path: '/plan-approvals',
      builder: (context, state) => const MyPlanApprovalsScreen(),
    ),
    GoRoute(
      path: '/my-bookings',
      builder: (context, state) => const CustomerBookingsScreen(),
    ),
    GoRoute(
      path: '/booking-checkout/:id',
      builder: (context, state) =>
          BookingCheckoutScreen(bookingId: state.pathParameters['id']!),
    ),
    GoRoute(
      path: '/link-whatsapp',
      builder: (context, state) => const WhatsAppLinkScreen(),
    ),
    GoRoute(
      path: '/connectors',
      redirect: (context, state) => '/link-whatsapp',
    ),
    GoRoute(
      path: '/become-vendor',
      builder: (context, state) => const BecomeVendorScreen(),
    ),
    GoRoute(
      path: '/venues',
      builder: (context, state) => const VenueListingScreen(),
    ),
    GoRoute(
      path: '/venues/:id',
      builder: (context, state) =>
          VenueDetailScreen(venueId: state.pathParameters['id']!),
    ),
    GoRoute(
      path: '/vendors',
      builder: (context, state) {
        final categoryId = state.uri.queryParameters['categoryId'];
        return VendorListingScreen(categoryId: categoryId);
      },
    ),
    GoRoute(
      path: '/vendors/:id',
      builder: (context, state) =>
          VendorDetailScreen(vendorId: state.pathParameters['id']!),
    ),
    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) {
        return UserShellScreen(navigationShell: navigationShell);
      },
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/home',
              builder: (context, state) => const UserHomeView(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/vendors_tab', // Remapped to Browse / Vendors
              builder: (context, state) => const VendorListingScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/planner',
              builder: (context, state) => const UserPlannerView(),
              routes: [
                GoRoute(
                  path: 'details/:id',
                  builder: (context, state) {
                    final id = state.pathParameters['id']!;
                    return EventPlannerScreen(eventTypeId: id);
                  },
                ),
              ],
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/profile',
              builder: (context, state) => const UserProfileView(),
            ),
          ],
        ),
      ],
    ),
  ],
);
