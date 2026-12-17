# Eventology UI & Persona Design Map

> Complete index of every screen, route, tab, shell, and UI component across all three Eventology personas (**Client**, **Vendor**, **Admin**), including authentication/role gates and exact file paths.

## Screenshot Directory Structure

```text
design_audit/
├── DESIGN_MAP.md
└── screenshots/
    ├── client/
    ├── vendor/
    └── admin/
```

---

## 1. Authentication, Entry & Role-Based Routing

**Router**: `eventology_app/lib/core/routing/app_router.dart` (`appRouter`, `GoRouter` with `authStateNotifier` refresh listenable)

| Route | Screen / Widget | Auth / Role Gate | File Path |
| :--- | :--- | :--- | :--- |
| `/` (Mobile) | `SplashScreen` | Public | `eventology_app/lib/features/auth/splash_screen.dart` |
| `/` (Web) | `UserHomeView(showFloatingChat: true)` | Public | `eventology_app/lib/features/user/home/user_home_view.dart` |
| `/loading` | `LoadingScreen` | Public (shown while `authStateNotifier.isLoading`) | `eventology_app/lib/core/routing/app_router.dart` |
| `/login` | `LoginScreen` | Public (authenticated users redirect to `/admin`, `/vendor`, or `/home`) | `eventology_app/lib/features/auth/login_screen.dart` |
| `/signup` | `SignupScreen` | Public (authenticated users redirect to `/admin`, `/vendor`, or `/home`) | `eventology_app/lib/features/auth/signup_screen.dart` |

### Role Redirect Matrix (`app_router.dart`)
- **Unauthenticated**: Allowed on `/`, `/loading`, `/login`, `/signup`, `/home`, `/venues`, `/venues/*`, `/vendors`, `/vendors/*`, `/vendors_tab`, `/become-vendor`. All other routes redirect to `/login`.
- **`role == 'admin'`**: Locked to `/admin*` routes; any other route redirects to `/admin`.
- **`role == 'vendor'`**: Locked to `/vendor*` routes; any other route redirects to `/vendor`.
- **Regular user (`role == 'user'` / other)**: Blocked from `/admin*` (redirects to `/home`) and `/vendor*` (redirects to `/become-vendor`).

---

## 2. Persona 1: Client (Public Website + Flutter App)

### 2A. Next.js Public Website (`D:\Projects\Eventology-Website\src`)

**Global Layout & Chrome**:
- `RootLayout` (`src/app/layout.tsx`) — Outfit + Playfair Display fonts, `AnalyticsProvider`
- `Navbar` (`src/components/Navbar.tsx`) — Sticky 5-pillar dropdown nav (`Home`, `Product`, `Resources`, `Company`, `Support`), `Browse`, `Open Web App` / `Launch Studio`
- `Footer` (`src/components/Footer.tsx`) — Brand summary, WhatsApp link, 4 sitemap columns, legal links, `llms.txt`

| Route | Page File | Key UI Components & Purpose |
| :--- | :--- | :--- |
| `/` | `src/app/page.tsx` | Editorial hero + 2-tab quick search (`venues`/`vendors` -> `/browse`), `PlanWithAiModal`, `DemoPlannerChat`, `ComparisonCarousel`, `PackagesSection`, `DepthFrame3D`, `CredoDrum3D`, `ScrollStory3D`, `EventJourneyBackground` |
| `/browse` | `src/app/browse/page.tsx` | Unified Venues & Vendors directory with type/category filters, search, and `PlanWithAiModal` |
| `/browse/[id]` | `src/app/browse/[id]/page.tsx` | Venue/Vendor detail view |
| `/app` | `src/app/app/page.tsx` | Web Studio gateway (`/studio/index.html` launch + inline `<iframe>` preview), Android APK download, 3-role workspace cards (Client, Vendor, Production & Escrow) |
| `/venues`, `/vendors` | `src/app/venues/page.tsx`, `src/app/vendors/page.tsx` | Redirects to `/browse` |
| `/services` | `src/app/services/page.tsx` | Service offerings |
| `/cost-estimator` | `src/app/cost-estimator/page.tsx` | Interactive cost estimator (`ScaleEstimator`) |
| `/pricing` | `src/app/pricing/page.tsx` | Pricing & milestone structure |
| `/packages/[id]` | `src/app/packages/[id]/page.tsx` | Curated package detail |
| `/escrow` | `src/app/escrow/page.tsx` | 25/50/25 milestone escrow explanation |
| `/about`, `/team`, `/careers`, `/partner`, `/testimonials` | `src/app/{about,team,careers,partner,testimonials}/page.tsx` | Company & partner pages (using `SitemapPageShell`) |
| `/support`, `/faqs`, `/contact`, `/technology` | `src/app/{support,faqs,contact,technology}/page.tsx` | Support, FAQs, contact, and platform architecture pages |
| `/privacy`, `/terms` | `src/app/{privacy,terms}/page.tsx` | Legal pages |
| `/resources/blog`, `/resources/case-studies`, `/resources/templates` | `src/app/resources/{blog,case-studies,templates}/page.tsx` | Editorial resources |

**Additional Website Components** (`D:\Projects\Eventology-Website\src\components\`):
- `AnalyticsProvider.tsx`, `CallbackModal.tsx`, `ComparisonCarousel.tsx`, `CredoDrum3D.tsx`, `DemoPlannerChat.tsx`, `DepthFrame3D.tsx`, `EventJourneyBackground.tsx`, `Footer.tsx`, `Navbar.tsx`, `PackagesSection.tsx`, `PlanWithAiModal.tsx`, `ScaleEstimator.tsx`, `ScrollStory3D.tsx`, `SitemapPageShell.tsx`.

---

### 2B. Flutter Client App (`eventology_app/lib/features/user`)

**Shell**: `UserShellScreen` (`eventology_app/lib/features/user/shell/user_shell_screen.dart`)
- **Desktop (`>= 960px`)**: Top `WebNavBar` (`eventology_app/lib/core/widgets/web_nav_bar.dart`) with brand logo, 5 nav links (`Explore`, `Venues & Palaces`, `Production Crews`, `5-Step AI Planner`, `Become a Partner`), city badge, auth CTAs (`Sign In`, `Get Started`), `+ New Event`, role portal badge, sign out.
- **Mobile (`< 960px`)**: Frosted bottom navigation bar with 4 tabs (`Explore`, `Catalog`, `AI Planner`, `Profile`) + center gold `+` FAB (`CreateEventSheet.show(context)`).
- **Global Overlay**: `FloatingAiConcierge` (`eventology_app/lib/features/user/ai/widgets/floating_ai_concierge.dart`).

#### Shell Tabs (`StatefulShellRoute`)
| Tab Index | Route | Screen / View | Auth Gate | File Path |
| :--- | :--- | :--- | :--- | :--- |
| 0 | `/home` | `UserHomeView` | Public | `eventology_app/lib/features/user/home/user_home_view.dart` |
| 1 | `/vendors_tab` | `VendorListingScreen` | Public | `eventology_app/lib/features/user/catalog/screens/vendor_listing_screen.dart` |
| 2 | `/planner` | `UserPlannerView` | Authenticated | `eventology_app/lib/features/user/planner/user_planner_view.dart` |
| 2 (nested) | `/planner/details/:id` | `EventPlannerScreen` | Authenticated | `eventology_app/lib/features/user/planner/event_planner_screen.dart` |
| 3 | `/profile` | `UserProfileView` | Authenticated | `eventology_app/lib/features/user/profile/user_profile_view.dart` |

#### Standalone Client Routes
| Route | Screen / View | Auth Gate | Key Components / Dialogs | File Path |
| :--- | :--- | :--- | :--- | :--- |
| `/venues` | `VenueListingScreen` | Public | Venue grid/list, search & filters | `eventology_app/lib/features/user/catalog/screens/venue_listing_screen.dart` |
| `/venues/:id` | `VenueDetailScreen` | Public (enquiry requires login) | `ManualEnquirySheet` | `eventology_app/lib/features/user/catalog/screens/venue_detail_screen.dart` |
| `/vendors` | `VendorListingScreen` | Public | `categoryId` query filter | `eventology_app/lib/features/user/catalog/screens/vendor_listing_screen.dart` |
| `/vendors/:id` | `VendorDetailScreen` | Public (enquiry requires login) | `ManualEnquirySheet` | `eventology_app/lib/features/user/catalog/screens/vendor_detail_screen.dart` |
| `/ai-chat` | `AiWorkspaceScreen` | Authenticated | `AgentChatPanel`, `AgentPipelineTracker`, `AgentSessionController` | `eventology_app/lib/features/user/ai/screens/ai_workspace_screen.dart` |
| `/my-events` | `MyEventsScreen` | Authenticated | `CreateEventSheet` | `eventology_app/lib/features/user/events/screens/my_events_screen.dart` |
| `/my-events/:id` | `EventDetailScreen` | Authenticated | `InteractiveTechnicalFloorplanViewer`, links to `/procurement/:workflowId`, `/booking-checkout/:id`, `/operations/live-ros` | `eventology_app/lib/features/user/events/screens/event_detail_screen.dart` |
| `/procurement/:workflowId` | `EventProcurementScreen` | Authenticated | `RfqPackageCard`, `RfqCategoryBadge`, `RfqStatusChip`, `PaymentMilestoneTimelineWidget`, `DeclineRfqDialog` | `eventology_app/lib/features/user/procurement/screens/event_procurement_screen.dart` |
| `/operations/live-ros` | `LiveRunOfShowScreen` | Authenticated | Live Run-of-Show timeline & station links | `eventology_app/lib/features/user/operations/screens/live_run_of_show_screen.dart` |
| `/operations/session/:eventId/station/:stationId` | `CrewStationScreen` | Authenticated | Station cue & crew checklist | `eventology_app/lib/features/user/operations/screens/crew_station_screen.dart` |
| `/my-enquiries` | `CustomerEnquiriesScreen` | Authenticated | `CustomerQuotationDialog` | `eventology_app/lib/features/user/enquiries/screens/customer_enquiries_screen.dart` |
| `/my-bookings` | `CustomerBookingsScreen` | Authenticated | `CustomerCancellationRequestDialog`, `CustomerCancellationStatusModal` | `eventology_app/lib/features/user/bookings/screens/customer_bookings_screen.dart` |
| `/booking-checkout/:id` | `BookingCheckoutScreen` | Authenticated | `_RazorpayCheckoutModal` | `eventology_app/lib/features/user/bookings/screens/booking_checkout_screen.dart` |
| `/link-whatsapp` | `WhatsAppLinkScreen` | Authenticated | WhatsApp account linking | `eventology_app/lib/features/user/whatsapp/whatsapp_link_screen.dart` |
| `/become-vendor` | `BecomeVendorScreen` | Public (onboarding requires auth) | Vendor onboarding & KYC submission | `eventology_app/lib/features/user/profile/become_vendor_screen.dart` |

**Shared Client / Core Widgets** (`eventology_app/lib/core/widgets/`):
- `WebNavBar` (`web_nav_bar.dart`), `WebFooter` (`web_footer.dart`), `ResponsiveWebContainer` (`responsive_web_container.dart`), `PrimaryButton` (`primary_button.dart`), `CustomTextField` (`custom_text_field.dart`).

---

## 3. Persona 2: Vendor (`eventology_app/lib/features/vendor`)

**Auth & Session Gate**:
- `appRouter`: Requires `isLoggedIn && role == 'vendor'` (all `/vendor*` routes).
- `VendorAuthWrapper` (`eventology_app/lib/features/vendor/vendor_session.dart`): Wraps `VendorShellScreen`; provides `VendorSession` inherited widget. Renders `MissingVendorProfileView` if no vendor doc is linked, or `VendorPendingApprovalView` if KYC/approval is pending.

**Shell**: `VendorShellScreen` (`eventology_app/lib/features/vendor/shell/vendor_shell_screen.dart`)
- Frosted 5-tab bottom navigation bar: `Dashboard`, `RFQs & Bids`, `Bookings`, `Settlements`, `Profile`.

### Vendor Shell Tabs & Standalone Routes
| Tab / Type | Route | Screen / View | Key Components / Dialogs | File Path |
| :--- | :--- | :--- | :--- | :--- |
| Tab 0 | `/vendor` | `VendorDashboardView` | KPI summary, quick actions to RFQs, settlements, availability | `eventology_app/lib/features/vendor/dashboard/vendor_dashboard_view.dart` |
| Tab 1 | `/vendor/enquiries` | `VendorEnquiriesView` | `VendorQuotationDialog` | `eventology_app/lib/features/vendor/enquiries/vendor_enquiries_view.dart` |
| Tab 2 | `/vendor/bookings` | `VendorBookingsView` | Active & past vendor bookings | `eventology_app/lib/features/vendor/bookings/vendor_bookings_view.dart` |
| Tab 3 | `/vendor/settlements` | `VendorSettlementsLedgerView` | 25/50/25 milestone payout ledger | `eventology_app/lib/features/vendor/settlements/vendor_settlements_ledger_view.dart` |
| Tab 4 | `/vendor/profile` | `VendorProfileView` | Business profile, portfolio & sign out | `eventology_app/lib/features/vendor/profile/vendor_profile_view.dart` |
| Standalone | `/vendor/availability` | `VendorAvailabilityView` | Calendar / date availability management | `eventology_app/lib/features/vendor/availability/vendor_availability_view.dart` |
| Standalone | `/vendor/rfqs` | `VendorRfqInboxView` | `VendorRfqCard`, `VendorQuotationSubmissionDialog` (accepts `vendorId`, `vendorName` query params) | `eventology_app/lib/features/vendor/rfq/vendor_rfq_inbox_view.dart` |

---

## 4. Persona 3: Admin (`eventology_app/lib/features/admin`)

**Auth Gate**: `isLoggedIn && role == 'admin'`.
**Route**: `/admin` -> `AdminDashboardScreen` (`eventology_app/lib/features/admin/admin_dashboard_screen.dart`).
**Navigation**: `OPS CONSOLE` AppBar (with Sign Out), 5-item `Drawer`, and 5-item bottom navigation bar switching between 5 consoles. Consoles 1–4 render a horizontal sub-tab selector.

### Admin Consoles & Sub-Tabs
| Console | Bottom Nav Label | Sub-Tab Index & Label | Tab Widget (+ Dialogs) | File Path |
| :--- | :--- | :--- | :--- | :--- |
| **0: Command Center** | `Command` | Overview (inline) | Executive KPI cards (`Gross GMV`, `Escrow Held`, `Active Live Gigs`, `Pending KYC`) + 4 console access tiles | `eventology_app/lib/features/admin/admin_dashboard_screen.dart` |
| **1: Catalog & KYC** | `Catalog & KYC` | 0: `Vendors (KYC)` | `AdminVendorsTab` (`_VendorFormDialog`) | `eventology_app/lib/features/admin/admin_vendors_tab.dart` |
| | | 1: `Venues (Audits)` | `AdminVenuesTab` (`_VenueFormDialog`) | `eventology_app/lib/features/admin/admin_venues_tab.dart` |
| | | 2: `Services` | `AdminServicesTab` | `eventology_app/lib/features/admin/admin_services_tab.dart` |
| | | 3: `Packages` | `AdminPackagesTab` (`_PackageFormDialog`) | `eventology_app/lib/features/admin/admin_packages_tab.dart` |
| | | 4: `Locations` | `AdminLocationsTab` | `eventology_app/lib/features/admin/admin_locations_tab.dart` |
| **2: Escrow & Finance** | `Finance` | 0: `Settlements Ledger` | `AdminSettlementsTab` | `eventology_app/lib/features/admin/admin_settlements_tab.dart` |
| | | 1: `Bookings & Refunds` | `AdminBookingsTab` (`_BookingFormDialog`) | `eventology_app/lib/features/admin/admin_bookings_tab.dart` |
| | | 2: `Payments Vault` | `AdminPaymentsTab` (`_PaymentFormDialog`) | `eventology_app/lib/features/admin/admin_payments_tab.dart` |
| | | 3: `Allocations` | `AdminAllocationsTab` (`_AllocationFormDialog`) | `eventology_app/lib/features/admin/admin_allocations_tab.dart` |
| **3: Live Operations** | `Live Ops` | 0: `Live Events` | `AdminEventsTab` (`_EventFormDialog`) | `eventology_app/lib/features/admin/admin_events_tab.dart` |
| | | 1: `Enquiries & RFQs` | `AdminEnquiriesTab` (`EnquiryFormDialog`) | `eventology_app/lib/features/admin/admin_enquiries_tab.dart` |
| | | 2: `Client Reviews` | `AdminReviewsTab` | `eventology_app/lib/features/admin/admin_reviews_tab.dart` |
| **4: Security & Audit** | `Security` | 0: `System Audit Logs` | `AdminAuditLogsTab` | `eventology_app/lib/features/admin/admin_audit_logs_tab.dart` |
| | | 1: `Notifications` | `AdminNotificationsTab` (`_NotificationFormDialog`) | `eventology_app/lib/features/admin/admin_notifications_tab.dart` |
| | | 2: `Platform Settings` | `AdminSettingsTab` (`_SettingsFormDialog`) | `eventology_app/lib/features/admin/admin_settings_tab.dart` |

### Unwired / Unreferenced Admin Tab Files
The following files exist in `eventology_app/lib/features/admin/` but are not currently imported or mounted in `AdminDashboardScreen`:
- `AdminAgentLogsTab` — `eventology_app/lib/features/admin/admin_agent_logs_tab.dart`
- `AdminAiPlansTab` — `eventology_app/lib/features/admin/admin_ai_plans_tab.dart`
- `AdminAiRecommendationsTab` — `eventology_app/lib/features/admin/admin_ai_recommendations_tab.dart`
- `AdminCancellationQueueView` (`_AdminCancellationDecisionDialog`) — `eventology_app/lib/features/admin/admin_cancellation_queue_tab.dart`
