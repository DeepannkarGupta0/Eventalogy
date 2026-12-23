# Eventology Web Studio - Page-by-Page Audit

**Date:** 23 December 2026
**Code base:** `D:\Projects\Eventology\eventology_app` (Flutter web studio at `/studio`), branch `audit/webapp-pages-2026-12-23` (from `cleanup/p2-docs-and-dead-code`).
**Method:** read every routed screen, admin tab, shared sheet/dialog and supporting widget in the current tree (read-only, no code changed). Website changes are covered separately by `design_audit/FULL_UI_UX_AUDIT_2026-12-22.md` and the `ui/website-redesign` branch.

## 1. Scope: pages covered

**Routed pages (30)**
- Auth/shell: Splash `/`, Loading `/loading`, Login `/login`, Signup `/signup`, User shell, Vendor shell.
- Customer: Home `/home`, Planner `/planner`, Planner details `/planner/details/:id`, Profile `/profile`, Browse vendors `/vendors` (same grid on `/vendors_tab`), Browse venues `/venues`, Venue detail `/venues/:id`, Vendor detail `/vendors/:id`, AI workspace `/ai-chat`, My events `/my-events`, Event detail `/my-events/:id`, Vendor quotes `/procurement/:workflowId`, Live run of show `/operations/live-ros`, Crew station `/operations/session/:eventId/station/:stationId`, My enquiries `/my-enquiries`, My bookings `/my-bookings`, Booking checkout `/booking-checkout/:id`, Messaging channels `/link-whatsapp` (`/connectors` redirects here), Become a partner `/become-vendor`.
- Vendor: Dashboard `/vendor`, Enquiries `/vendor/enquiries`, Bookings `/vendor/bookings`, Settlements `/vendor/settlements`, Profile `/vendor/profile`, Availability `/vendor/availability`, Quote requests `/vendor/rfqs`.
- Admin `/admin`: desk overview + **19 mounted tabs** (Vendors, Venues, Services, Packages, Locations, Settlements, Bookings, Cancellation queue (inside Bookings), Payments, Allocations, Events, Enquiries, Disputes, Reviews, Users, Audit logs, AI plans, Agent logs, Notifications, Settings) + **1 unmounted tab** `AdminAiRecommendationsTab` (dead code).

**Shared surfaces (12):** Create event sheet, Manual enquiry sheet/admin `EnquiryFormDialog`, Customer quotation dialog, Cancellation dialogs, Decline quote dialog, Vendor quote submission dialog, Vendor RFQ card, Floorplan viewer, Payment milestone timeline, Quote package card, AI chat panel + floating concierge, Auth provider buttons, `VendorSession` wrapper, `AdminFilterBar`/pills/confirm dialog.

## 2. Legend

- **Recent:** redesigned in the 22-23 Dec UI passes; audit lists only remaining gaps.
- **Legacy:** not yet redesigned; needs full pass.
- **P0** blocks trust or money; **P1** usability/consistency; **P2** polish.

---

## 3. Vendor pages (audit 23 Dec 2026)

### 3.1 Dashboard - `vendor/dashboard/vendor_dashboard_view.dart`
**Status:** Legacy. Hub with profile header, booking banner, payout banner, metrics, shortcuts and leads list.
- **Trust/data (P0):**
  - Rating defaults to `0.0` (line 135) and bank defaults to `"Bank"` / `"OK"` (260) even when not set.
  - Verified tick always shows (96-100) even for unverified vendors.
  - Earnings always render as `₹0.0L` style (327).
- **Copy/jargon (P1):** `VERIFIED KYC` (104), `PRODUCTION RFQ` (367), raw `Status: ${enquiry.status}` snake_case (769), raw `Enquiry #abcde` ID (731).
- **Layout/typography (P1):** header Row (53-114) has a non-flexible business-name column, so long names overflow on phones; 9-11px text in several spots (106, 266, 379, 452, 523, 644, 659, 718); hardcoded `Color(0xFF1E1B10)` (156); fixed `height: 120` lead image (678).
- **States (P1):** booking/metrics `StreamBuilder`s ignore loading and error states, showing "No Upcoming Bookings" or zeros while loading; `active.first` assumes the stream is already sorted (191).
- **Good:** shortcut grid, honest empty state on leads list, tooltips/keys, clear card hierarchy.

### 3.2 Quote requests inbox - `vendor/rfq/vendor_rfq_inbox_view.dart`
**Status:** Partially redesigned (header, summary, filters, error/empty states done).
- **P1:**
  - Error handler in `_loadPackages` discards the error and stores the string `'failed'` (105-110) - okay as a flag but brittle; no retry-specific text.
  - Filter chips are in a fixed `height: 36` (455, 489) - below 44-48px tap target.
  - Selected status chip uses `textPrimary` on `surfaceHighlight` (503-510) - low contrast.
- **P2:** total quoted uses `toStringAsFixed(0)` without Indian digit grouping (390).
- **Good:** loading, filter-aware empty state, error + retry, refresh tooltip, max-width layout, plain task-based metric labels.

### 3.3 Quote request card - `vendor/rfq/widgets/vendor_rfq_card.dart`
**Status:** Legacy widget.
- **P1:**
  - Raw `Escrow Milestone: ${paymentMilestoneId}` in monospace (444).
  - `Acknowledge` action can still show when already acknowledged (only checks dispatched + not terminal, 286).
  - Item price lookup silently falls back to a zero-rate object when unmatched (204-209, 259).
  - Expand/collapse `InkWell` (159-167) has tiny vertical padding and no `Semantics` expanded state.
- **P2:** ALL-CAPS 10-11px section labels (355, 379, 407, 431) and 11px spec/note text.
- **Good:** awarded/declined banners explain outcome and reason; delivery commitment shown; disabled while processing.

### 3.4 Quote submission dialog - `vendor/rfq/widgets/vendor_quotation_submission_dialog.dart`
**Status:** Legacy dialog.
- **Trust (P0):** prefills every line-item rate from `estimatedRatePaise` (49-51, 73-81) and the total from the baseline estimate, so pressing submit can send the buyer's estimate back as the vendor's quote. Rates should start empty or be clearly marked "your rate".
- **P1:**
  - Raw exception shown (179).
  - ALL-CAPS 11px labels throughout (221, 300, 412, 469, 522, 588, 625, 692); header still says `SUBMIT QUOTATION` when editing.
  - "PROPOSED COUNTER-BID RATE" is confusing for a vendor (469); close button has no tooltip (245).
- **Good:** validation, busy spinner, inline error, input formatters, "Sum to total".

### 3.5 Enquiries - `vendor/enquiries/vendor_enquiries_view.dart`
**Status:** Legacy.
- **Test hook in production (P1):** `vendorId == 'test_vendor_id'` branch (42).
- **Errors/trust (P1):** raw exception strings shown (87, 502, 455); raw ID prefix (215); raw status text `No vendor accepted enquiries.` (111) and `q.status.toUpperCase()` (549).
- **Layout (P1):** date + guests + venue Row has no wrap/flex (225-273) - overflows on phones; fixed `SizedBox(width: 500)` dialog (830); 10-11px text (382, 436, 887, 910, 987).
- **Actions (P1):** decline happens immediately with no confirmation (304, 444); tabs are bare `GestureDetector` with small vertical padding and no semantics (168-171); remove-item button has no tooltip (954).
- **Good:** loading/error/empty states, controller disposal, submit spinner, test keys.

### 3.6 Bookings - `vendor/bookings/vendor_bookings_view.dart`
**Status:** Legacy (only copy softened and tokens swept).
- **Data (P1):** `in_delivery` tab includes `rejected` bookings (142); unknown status falls back to "Start Preparation" (549) - could re-trigger a milestone.
- **Errors/copy (P1):** raw errors (79, 602, 808); raw snake_case status in empty copy (100) and snackbar (593); raw ID prefix (235); ALL-CAPS snake_case badge (509); admin jargon "administrative verification" / "Submit for Admin Review" (434, 461, 827).
- **Actions (P1):** no confirmation before advancing milestones (563); no flat-sheet/dialog type guard; note/URL controllers never disposed (614-615).
- **Typography/contrast (P1):** hint text uses `AppColors.glassBorder` (683, 748) - practically invisible; 9-11px PAID/UNPAID and notice text (293, 511).
- **Good:** loading/error/empty states, disabled in-flight actions, keyboard inset, test keys. Existing `vendor_fulfillment_test.dart` depends on several exact labels/keys.

### 3.7 Settlements ledger - `vendor/settlements/vendor_settlements_ledger_view.dart`
**Status:** Legacy, heavy developer wording.
- **Copy (P1):** "Internal Vendor Financial Statements" (69), "Disbursement Gateway Boundary" (215), `payout_not_configured` raw code (1018), "Disbursement Gateway Unconfigured" (1007), "Manual Ledger Reconciliation Recorded" (941), "PROVENANCE & LEDGER IDENTIFIERS" (860).
- **Raw data (P1):** `serviceId` (643) and full settlement/event/allocation/booking IDs (806, 1131-1138).
- **Errors (P1):** raw exception string (129).
- **Layout (P1):** balance cards in a plain Row (253-299) with 11px labels risk cramping/overflow; 10-11px text widely (70, 227, 348, 482, 529, 559, 622, 667, 728, 910, 975, 1035, 1187).
- **Bug (P1):** pull-to-refresh completes immediately because `onRefresh` is not awaited (170).
- **Good:** loading/error/empty, filter chips, detail sheet, keys/tooltips. `vendor_settlements_ledger_test.dart` runs against this screen.

### 3.8 Availability - `vendor/availability/vendor_availability_view.dart`
**Status:** Legacy.
- **Errors/data (P1):** raw error strings (143, 218); unknown saved time silently falls back to `items.first` 06:00 (1207); hardcoded `Asia/Kolkata` fallback (190, 567); "Customer PII" jargon (1092); raw uppercase status (1174).
- **Actions (P1):** removing a chip/blackout has no confirmation (395, 1050); no unsaved-changes warning when leaving; no tooltips on refresh (427) or capacity +/- (915, 945); `textPrimary` on `error` red for "Add Blackout" (383) has contrast risk.
- **Typography (P1):** 9-11px text across cards (570, 616, 676, 716, 907, 1022, 1042, 1093, 1158, 1177).
- **Good:** loading/error/retry, validation, test keys, snackbar feedback, empty states. `vendor_availability_test.dart` expects exact copy/keys.

### 3.9 Profile - `vendor/profile/vendor_profile_view.dart`
**Status:** Legacy.
- **Data (P0/P1):** `basePrice ?? 0.0` shown as `₹0 / per event` (436, 445) instead of "Price on request"; rating defaults to `0.0` (305); vendor type defaults to `'Vendor'` (356).
- **Field mismatch (P1):** label is "Base Price (INR)" but the field saves `baseDayRatePaise` (61, 90) - unit/name mismatch.
- **Images (P1):** `Image.network` / `NetworkImage` have no loading/error placeholder (189, 247, 253).
- **Actions/errors (P1):** sign out has no confirmation (508); raw `$e` snackbars (105, 166); invalid photo URL silently closes dialog (148); controllers not disposed (17-23).
- **Typography (P2):** ALL-CAPS 10px labels (288, 320, 366, 420, 469).
- **Good:** edit dialog, tooltips, add-photo flow.

### 3.10 Shell - `vendor/shell/vendor_shell_screen.dart`
**Status:** Recently redesigned (desktop rail + mobile bottom bar).
- **Accessibility (P2):** desktop rail items lack `Semantics(selected/button)` while mobile items have it (156-209 vs 234).
- **Naming (P2):** mobile tab "Payments" opens the settlements ledger while the dashboard calls it "Settlements"; mobile label font 11.5px (266).
- **Good:** 54px min-height mobile targets, safe areas, ellipsis, active indicator, responsive at 1024px.

### 3.11 Auth wrapper - `vendor/vendor_session.dart`
**Status:** Legacy UI.
- **P0/P1:** signed-out state says "Authentication required." and Retry just rebuilds with no sign-in action (256-262).
- **P1:** raw `snapshot.error` shown (204); `_handleRefresh` uses a fake 600ms delay and checks stale `widget.vendor` (300-304); silent `catch (_)` on sign-out (59, 363, 666); raw exception text (589).
- **P1 contrast:** missing-profile button uses `textPrimary` on `primary` (112).
- **Copy (P2):** ALL-CAPS `PARTNER PORTAL` (331), `STATUS: ...` (478); "authenticated" (96), "administrator dashboard" (589).
- **Good:** loading, error + retry, pending/rejected/suspended states, tooltips, sign-out paths.

---

## 4. Customer booking, enquiry & operations pages

### 4.1 My bookings - `user/bookings/screens/customer_bookings_screen.dart`
**Status:** Legacy (error message and recent token sweep only).
- **P1:** raw `bookingId` prefix (233); raw `$e` snackbar (411); stream error state has no retry action (85-119) despite copy saying try again; header Row with unexpanded booking title + badges can overflow (229-248); filter Row not scrollable (178); ALL-CAPS title/badges (57, 424-444, 468); 10px badge text (457, 481); hardcoded hex (423-435, 467); small button padding (298, 362).
- **Tests:** `booking_checkout_test.dart` pins 'MY BOOKINGS', filters 'All'/'Payment Due'/'Paid', 'Booking #BK_PHOTO', 'Booking #BK_DECOR', 'Checkout & Pay', 'View Invoice & Receipt', 'No Bookings Yet'; `cancellation_refund_test.dart` pins `cancel_booking_btn_<id>`, `view_cancellation_btn_<id>`, 'CANCELLATION REQUESTED'.
- **Good:** empty/filter-empty/sign-in states, honest error copy.

### 4.2 Booking checkout - `user/bookings/screens/booking_checkout_screen.dart`
**Status:** Legacy, test-heavy.
- **P0/P1 trust:**
  - Vendor shown as raw `vendorId` instead of name (485-487); many raw IDs (449, 527, 871, 1373).
  - Raw exceptions (106, 231, 1244, 1268).
  - Dev/internal wording: "cryptographically verified" (788-789), "Settlement Ledger"/"internal allocation ledger" (798-799), "fully funded" (217), "Test payment" label (1336), "Payouts... not enabled yet" (803-804).
  - Payment method choices (UPI / Card / Net banking) do not change the simulated flow (fake choice); optimistic local `paid` fallback if server re-fetch fails (213).
  - Checkout modal Column not scrollable (1283) - keyboard/small screen overflow.
- **P1 layout/type:** ALL-CAPS labels (263, 517, 732, 918, 1124); 9-10.5px fonts (819, 828, 1082, 1339, 1376); hardcoded hex (1175); header/date rows can overflow (445-458, 462-494).
- **Tests:** `booking_checkout_test.dart` pins many exact strings/keys (`initiate_checkout_button`, `simulate_checkout_success_btn`, `simulate_checkout_decline_btn`, `cancel_checkout_btn`, 'Razorpay Secure Checkout', 'Payment Verified & Recorded on Ledger', 'Payment declined', 'Checkout was cancelled by user', etc.). Any copy change must update that test.
- **Good:** server-side order, signature verify, success/error banners, retry, max-width, paid receipt state.

### 4.3 Cancellation dialogs - `user/bookings/widgets/cancellation_dialogs.dart`
**Status:** Legacy.
- **P1:** raw exceptions (71, 107, 525); internal jargon "administrative policy review" (183), "Commercial Policy Assessment" (374), policy version chip (386), "formally confirmed by an administrator" (414), "sandbox test-double mode... No real money moved" (677), "Refund Executed (Simulated)" (601); request ID shown (575); 10-11px text (387, 410, 415, 678, 745); many hardcoded hex colours (398, 405, 518, 595, 606, 631-646, 667-678, 727-731); reason field disables submit under 5 chars with no inline hint (80, 329).
- **Tests:** `cancellation_refund_test.dart` pins dialog labels, policy name/version, keys and refund notice copy. Copy changes need matching test updates.
- **Good:** estimate preview, consequence warning, withdraw confirmation, loading/error/retry, scrollable body.

### 4.4 My enquiries - `user/enquiries/screens/customer_enquiries_screen.dart`
**Status:** Legacy.
- **P1:** raw `snapshot.error` shown (128); raw `vendorId` fallback title (248-250); ALL-CAPS title/badges (67, 456-467); tiny 10-11px (428, 482, 533); hardcoded hex (401-402, 454-466, 500-519); date+guests Row can overflow (317-350); jargon "curated collections" (148), "partner allocated" (504), "catalog" (510).
- **Tests:** `customer_enquiries_test.dart` pins 'MY ENQUIRIES', 'No Enquiries Yet', 'Explore Catalog', status chips, error text 'Firestore network connection failed' (friendly error copy requires test update), 'Sign In Required'; `vendor_quotation_workflow_test.dart` pins `review_quote_<id>`. Good: loading/error/empty/sign-in states, scrollable filter chips.

### 4.5 Customer quotation dialog - `user/enquiries/widgets/customer_quotation_dialog.dart`
**Status:** Legacy.
- **P1:** raw exceptions (61, 154, 243); raw booking reference (432); jargon "atomic confirmed booking... reserves vendor allocation" (660); ALL-CAPS headings (278, 488-489, 552, 730, 769, 785); 10-11px text (103, 661, 827); hardcoded hex (119, 410, 419, 576-583, 702, 725-731, 800, 813); fixed `maxHeight: 720` may overflow small screens (255); `_handleDecline` controller not disposed (164).
- **Tests:** `vendor_quotation_workflow_test.dart` pins 'QUOTATION DETAILS', `accept_quote_btn`, `decline_quote_btn`, 'Confirm Quotation Acceptance', 'Accept & Book', '✓ QUOTATION ACCEPTED & BOOKED', 'Decline Quotation', 'QUOTATION DECLINED'. Good: confirm-before-accept, decline reason, expired handling, loading/empty/error, scrollable body.

### 4.6 Live run of show - `user/operations/screens/live_run_of_show_screen.dart`
**Status:** Legacy, largest remaining visual/trust gap (18 hex literals, 108 `Colors.*`, 22 tiny fonts).
- **P0 trust:** silent mock/demo data shown as live via `LiveOperationsClientService`; fake defaults 'Main Stage Run of Show' (618), 'Live mic balance'/'Standard state'/'Main screen roll' (930-934), curfew defaults (356-360); CSV "export" only shows a snackbar (520-527); PDF "export" only displays a fake hash (538-580). CSV/PDF/hash are not real files.
- **P0/P1 errors:** raw `err.toString()` (71, 100, 683); unhandled async errors in safety hold/release/curfew/telemetry actions (179, 212, 290, 496).
- **P1:** ALL-CAPS everywhere; 9-11px text (749, 1082, 1096, 1258); hardcoded hex across screen (594-596, 630-634, 730-816, 861, 925-983, 1077-1180, 1232); deprecated `withOpacity` (390-395, 603-605, 782, 842, 861, 878, 1167, 1209); fixed 90px label column (1014) and 60px cue pill (1164) can overflow; header Row unexpanded (853-897); jargon 'LOCAL SMPTE' (749), 'AI Curfew Compression applied' (504), 'broadcast-grade' (560), 'SHA-256 Verification Hash' (563), 'LIVE ROS' (611).
- **Tests:** `live_run_of_show_screen_test.dart` and `curfew_and_export_test.dart` pin many labels/keys/tooltips including 'LIVE ROS', 'LOCAL SMPTE', 'CREW STATION TELEMETRY', 'Curfew Sentinel', 'Apply Curfew Compression', 'Call Sheet PDF Ready', 'SHA-256 Verification Hash:', fake export snackbars. Changes must update these tests.
- **Good:** timers/streams disposed, safety hold confirm dialog, tooltips, cue filters.

### 4.7 Crew station - `user/operations/screens/crew_station_screen.dart`
**Status:** Legacy (11 hex literals, 51 `Colors.*`, 10 tiny fonts).
- **P0/P1:** hardcoded 7-station config (31-81); missing telemetry defaults to 'CHECKED_IN', showing a fake ready state (359); raw errors (115, 348); unhandled async errors on ready toggle/report/update (133, 248); issue dialog Column not scrollable (173) - keyboard overflow; no confirmation for critical alert; ALL-CAPS labels; 10-11px text (182, 191, 215, 311, 639); hardcoded hex (162, 293, 295, 405, 477, 617, 524); AppBar dropdown crowds narrow widths (321).
- **Tests:** `crew_station_screen_test.dart` pins station names, 'STATION STATUS: CHECKED_IN', 'ACKNOWLEDGE STANDBY (TAP READY)', 'YOUR STATION CALLOUT', 'Report Issue' etc.
- **Good:** safety hold banner, one-tap ready, department cue highlighting, disposal.

### 4.8 Live operations client - `operations/services/live_operations_client_service.dart`
**Status:** Legacy service behind the two screens above.
- **P0 trust:** silently falls back to a generated demo session on any HTTP/SSE failure (40-44, 81-83, 110-148, 179-197, 220-252, 273-333, 349-385) with no demo/live indicator; only "safety" errors rethrown (111); `activeIssue: null` silently ignored (171, 191); fake PDF returns empty-string SHA-256 displayed as real (380-385); `http.Client` never closed (59-80); SSE parser ignores `event:` and multi-line data.
- **Fix direction:** surface a clear "Demo preview - not connected to a live show" banner or make live mode require a real session, and stop pretending CSV/PDF/hash exports succeeded.

### 4.9 Vendor quotes - `user/procurement/screens/event_procurement_screen.dart`
**Status:** Recently redesigned.
- **P1:** tests in `event_procurement_test.dart` still assert old labels ('PROCUREMENT PIPELINE', 'TOTAL ESTIMATE', 'RFQ PACKAGES (3)', 'Confirm Acceptance', 'Quotation accepted! Escrow milestone: ...', 'Failed to Load Procurement Pipeline', 'Try Again') - update tests to current copy.
- **P1 logic:** optimistic local accept if API omits `package` (207-210); one global processing flag disables every card; no offline vs server distinction; amounts rounded to whole rupees (121).
- **Good:** plain copy, confirmations, scrollable filters, pull-to-refresh, loading/error/empty states, max-width layout, >=44 tap targets, no raw exceptions.
- **Widgets still legacy:**
  - `payment_milestone_timeline_widget.dart`: ALL-CAPS 'ESCROW MILESTONES' (66), 10px text (114, 144, 174, 373), hardcoded hex, fake milestone ID fallback `pay-milestone-${pkg.id}` (253-254, 370), raw `assignedVendorId` (340), amount formatting without Indian grouping (22). Tests pin 'ESCROW MILESTONES', 'ESCROW READY', milestone IDs.
  - `rfq_package_card.dart`: hardcoded hex (47, 183-202, 245-266, 378), ALL-CAPS (115, 139), 10-11px text (118, 142, 170, 228, 277, 416), raw `paymentMilestoneId` (274), unformatted ISO deadline (225), top row can overflow on narrow widths (60-66, 108-174), expand `InkWell` tap target <48 (395-409), "Escrow" jargon (264).
  - `rfq_category_badge.dart` / `rfq_status_chip.dart`: hardcoded status colours, uppercase 10px labels; good icon+colour+label.
  - `decline_rfq_dialog.dart`: legacy tests expect 'Decline Quotation' but current copy says 'Decline quote' (needs test update); non-scrollable narrow Column (39) keyboard risk; 11px label (84).

---
## 5. Admin console (`/admin`)

### 5.1 Dashboard / shell - `admin_dashboard_screen.dart`, `admin_widgets.dart`
**Status:** Recently redesigned (desktop rail, mobile bottom nav, responsive metric grid, shared filter bar/pills/confirm dialog).
- **Data accuracy (P1):** overview label "Open disputes" shows total disputes count (94, 738-743) - all disputes, not only open ones; "Vendors awaiting verification" query uses `verified == false` (87-91), which misses vendor docs where the field is missing. Rename labels or count correctly.
- **Accessibility (P2):** desktop rail items ~42px high and no `Semantics(selected/button)` (342-382); sub-tab pills `minHeight: 36` (1112) below 44; dropdown helper has no semantic label (admin_widgets 94-128); `adminShortRef` still shows short ID fragments in cards.
- **Loading/polish (P2):** loading KPIs show only "—" instead of a skeleton; hardcoded `Colors.black` foregrounds on primary/error buttons (`admin_dashboard_screen.dart` 234/340/394/463/1124, `admin_widgets.dart` 137/141/148/199).
- **Good:** honest loading/error/retry for live metrics, sign-out confirm, max-width overview, responsive grid, consistent tokens in shared widgets.

### 5.2 Catalog console tabs

**Vendors - `admin_vendors_tab.dart`** (recently redesigned, strongest tab)
- Error retry only calls `setState(() {})` (66); form requires raw "User ID (Owner)" (544); raw snake_case status/pricing dropdown values (585-601); master-data failure logs literal `\$e` (501-518); controllers not disposed; no saving guard.
- Verify/activate has no confirm for state-changing actions; verify silently falls back to a client write on API failure (370-391); hardcoded ₹ (203).

**Venues - `admin_venues_tab.dart`** (legacy)
- P1: delete/suspend/activate/verify fire immediately with no confirmation, no await/error handling (155-184).
- P1: trailing Row of up to 5 icon buttons overflows on phones (151-186); edit/delete lack tooltips (178-184).
- P1: no empty state (77-84), error has no retry (34-47), shows `₹0 - ₹0` when prices null (144), `N/A (N/A)` (141).
- P2: master-data error logs literal `\$e` (267); no price validation (339-358); controllers not disposed; no save guard.

**Services - `admin_services_tab.dart`** (legacy)
- P0/P1: "Seed Initial Services" writes sample/seed data with no confirmation or guard (252-291); snackbar dumps raw error list (271-274).
- P1: header Row (title + 2 big buttons) overflows on phones (239-306); delete confirm exists but delete call has no try/catch (410-414); edit/delete no tooltips (371-380).
- P1: currency hardcoded `$` (365), raw `pricingModel` snake_case, unformatted price; Cancel styled red (179); `_fetchCategories` no error/mounted handling (34-42); no search/filter; error no retry.

**Packages - `admin_packages_tab.dart`** (legacy)
- P1: delete fires directly with no confirmation (152); activate/deactivate unawaited with no error UI (135-144); trailing 4-button Row overflow risk (128-154); edit/delete no tooltips (146-153).
- P1: no empty state (69-76); master-data failure logs `\$e` (212); discount not validated; controllers not disposed; no save guard. Hardcoded ₹ (123).

**Locations - `admin_locations_tab.dart`** (legacy)
- P1: title + button Row overflow risk (230-253); Cancel styled red (172); delete error unhandled (350-354); edit no tooltip (311-315); error no retry.
- P1/P2: raw `Lat/Lng` technical values on cards (305); defaults `0.0` coordinates shown as real (120, 142).

### 5.3 Finance console tabs

**Settlements ledger - `admin_settlements_tab.dart`** (strong states, test-constrained, biggest admin file)
- Preserve keys/copy pinned by `admin_settlements_tab_test.dart`: search field, status dropdown, tabs, eligible allocation cards, policy checkbox, propose/approve/reject/reconcile dialogs, exact strings ('Confirm Settlement Approval', 'Rejection reason is required.', 'Reference must be at least 6 characters.', 'Evidence must be substantive (at least 10 chars).', 'Gross Contracted Amount', 'Platform Fee BPS', '1000 bps (10.0%)', '50 bps (0.5%)', 'Vendor ID', 'Payment ID', 'ELIGIBLE FOR REVIEW', 'BLOCKED', 'APPROVED - PAYOUT NOT CONFIGURED', 'MANUAL LEDGER RECONCILIATION RECORDED', 'Early Partner Rate: 5% (500 bps)'). Copy cleanup requires test updates.
- P1: search/dropdown/refresh Rows (245-385) and 3-button action Row (995-1050) overflow on phones; 10px badges (847) and 11px labels; raw IDs throughout (685, 742, 896, 974, 1119-1124, 1318).
- P1: raw developer wording in main copy ("bps", `payout_not_configured`, `manual_ledger`, "integer paise financial invariants") (409, 754, 1099, 1170, 1569); raw exceptions shown (570, 624); deprecated `AppColors.accentPurple` (868).
- P1 logic: sends fallback fake payment id `'pay_auto_${allocation.eventId}'` when `paymentId` is null (1599) - stop inventing IDs.
- Good: confirmation dialogs, duplicate-submit lock, loading/empty/error states, refresh tooltip, tests cover flows.

**Bookings - `admin_bookings_tab.dart`** (partly redesigned card/filter/confirm)
- P1: header Row (non-flexible BKG title + payment pill) overflow risk (243-290); cards show only short IDs instead of customer/vendor/event names (247, 294, 349, 431-472).
- P1: payment pill labels refunded/failed/cancelled bookings as "PENDING PAYMENT" (223, 279); action buttons 44px (okay) but container margins tight; hardcoded ₹ (326, 790); hardcoded black shadow (232).
- P1/P2: form controllers not disposed (568-569); master-data failure silent; "New booking" opens only an info dialog dead-end (686-699); list error has no retry.

**Cancellation queue - `admin_cancellation_queue_tab.dart`** (mounted inside Bookings, legacy)
- P1: filter Row search + long status dropdown + refresh overflow risk (80-140); tiny 10-11px texts (258, 294, 317, 339, 365, 459, 682, 724, 1053, 1090); `_buildRow` without Flexible overflows long IDs (1083-1101); close button no tooltip (667-674).
- P1: raw request/booking/customer/vendor/allocation IDs (246, 255, 679, 743-746) and raw `refund_approved` (407); "paise" input jargon (889-905); sandbox/dev copy shown to admins ("Simulated Sandbox Refund Execution", "sandbox test-double mode", `payout_not_configured`) (618, 991-1000); "phone verification logs" dev hint (829).
- P1 actions: Approve / Reject / Execute Refund submit in one tap inside dialog with no final confirmation (929-975, 1007-1035). Good: loading lock, error retry, controller disposal.

**Payments - `admin_payments_tab.dart`** (legacy)
- P1: its own 3-control filter Row is not `AdminFilterBar` and clips on phones; long uppercase dropdown labels (104-167).
- P1: cards show raw payment/event/booking/customer/transaction IDs and raw uppercase method/status (176-187); no sorting; error no retry; deprecated `value` on dropdowns (122, 149).

**Allocations - `admin_allocations_tab.dart`** (recently partly redesigned)
- P1: cards show only short IDs for event/assignedBy/vendor/venue/service (146-155, 172); raw lowercase status/filters (120-130, 181).
- P1: form asks "Assigned By (User ID)" (481-486); raw uppercase status dropdown (552-562); dropdowns lack `isExpanded` (422-479); silent master-data failure (396-397); controllers not disposed; no save guard; error no retry.
- Good: delete confirmation + error handling.

### 5.4 Live operations tabs

**Events - `admin_events_tab.dart`** (card/filter/confirm redesigned)
- P0 data loss: editing an event rebuilds `requirements` from notes only, wiping other requirement keys (612-614).
- P1: form asks raw "Customer ID (User ID)" (456); raw `PARTIALLY_PAID` (568); dropdowns lack `isExpanded` (461-543); silent master-data failure (423-424); controllers not disposed; list error no retry; hardcoded ₹ (168).

**Enquiries - `admin_enquiries_tab.dart`** (card redesigned, test-constrained)
- Preserve `EnquiryFormDialog` copy/keys pinned by `admin_enquiry_dialog_test.dart`: 'Edit Venue Enquiry' (445), 'Guests: 250' (494), keys at 507/516/538/562/601/609/634/651, exactly three 'Required' errors for normal enquiries, 'RESPONDED' (625), venue requirement preservation (662-685).
- P1: cards show raw short enquiry/event/customer IDs (160, 178); status pill uses lowercase original status (168) and colours declined/cancelled with success colour (169-171); filter list (105-119) does not match form statuses (613-621); master-data error silent (423-424); dropdowns lack `isExpanded` (515-584); error no retry; hardcoded shadow (142).

**Disputes - `admin_disputes_tab.dart`** (legacy)
- P1: raw booking ID (169) and raw doc ID fallback (`Dispute #...`, 145); no search/filter; `.limit(100)` only (108); resolution write has no try/catch or loading guard (82-99); controller not disposed (17); no audit log entry; empty state says "No active disputes" though list includes all statuses (130); error no retry; 11px notes (180).

**Reviews - `admin_reviews_tab.dart`** (legacy)
- P1: raw review/event/customer/vendor IDs (121-128); delete button no tooltip (139-141); delete is fire-and-forget, no error/snackbar (161); dialog not styled with tokens (150); error no retry.

### 5.5 Security & admin support tabs

**Users - `admin_users_tab.dart`** (recently redesigned)
- P2: menu labels/role filter good, confirmations for role/disable good; search error state has no retry button (just message); `adminShortRef` ID stays in card (ID line); no server-side pagination (limit 100).

**Audit logs - `admin_audit_logs_tab.dart`** (legacy)
- P1: raw JSON metadata, IDs, action/role slugs displayed in main card text (145-158, 170-178); monospace 12px; hardcoded `Colors.black12` (167); raw lowercase filter slugs (104, 117-125); error no retry; sorts snapshot list in place (53).

**Agent logs - `admin_agent_logs_tab.dart`** (legacy)
- P1: raw log/task IDs, snake_case `agentType`, raw JSON input/output in cards (119-152); monospace 12px and `Colors.black12` (165-172); raw agent filter values (96-100); error no retry; raw exception-style labels good candidates for collapsible "Details".

**AI plans - `admin_ai_plans_tab.dart`** (legacy)
- P1: raw plan/event/user IDs (113, 117), raw JSON requirements/recommendations (134-140), hardcoded `$` budget (126), raw status filter (93-98), `Colors.black12` (153) + monospace 12px, error no retry.

**AI recommendations - `admin_ai_recommendations_tab.dart`** (UNMOUNTED dead page)
- Not imported or routed from the dashboard. If kept, wire a real console tab; if not needed, delete it (plus raw ID/status UI at 117-144 and no-retry error).

**Settings - `admin_settings_tab.dart`** (legacy, risky)
- P1: raw `settingId` title (64); only raw JSON editor exposed (112-123); `jsonDecode` cast crashes on valid non-object JSON (145); raw exception shown (147); no dirty/cancel confirm, no save loading/disable (137, 142); controller not disposed (93); edit icon no tooltip (70); error no retry.

---
## 6. Auth, customer core, catalog, profile, planner & AI pages

### 6.1 Auth pages

**Splash - `auth/splash_screen.dart`**
- Fixed 2-second `Future.delayed` (34) and a remote Unsplash image with no error fallback (63-66). No retry state if routing fails.
- Good: mounted check, role-based routing, brand spelling fixed.

**Login - `auth/login_screen.dart`**
- Forgot-password dialog silently does nothing on empty email (97) - no validation message.
- Missing `keyboardType: emailAddress`, autofill hints and password visibility toggle (395-397); subtitle 10px (255), links 12px.
- Remote background image lacks `errorBuilder` (189); good friendly auth errors/loading/responsive scroll.

**Signup - `auth/signup_screen.dart`**
- Account is created before the vendor profile; if `createVendor` fails, catch shows "Couldn't create your account" even though the login already exists (102-147). Needs specific copy + retry path.
- Category fetch failure has no retry button (56-58, 343-351).
- Role toggle is a bare `GestureDetector` without button semantics (227, 251). Good: validation, loading state, friendly errors.

**Auth provider buttons - `auth/auth_provider_buttons.dart`**
- Raw exceptions shown (`e.toString()`, 31, 43, 204-207).
- Tiny "OR SIGN IN WITH" 10px (314), provider labels 12px (407); Google button is a plain "G" circle (276-283).
- OTP dialog does not reset state if closed mid-flow; no resend/timer. Good: busy guards, inline errors, mounted checks.

**User shell - `user/shell/user_shell_screen.dart`**
- Bottom nav labels 10.5px (107); nav items and FAB are raw `GestureDetector` without semantics/tooltips; nav tap area ~38px high (90-133).
- Good: correct tab mapping, responsive switch to WebNavBar.

### 6.2 Events & event detail

**My events - `user/events/screens/my_events_screen.dart`**
- Location falls back to `'Raipur'` and shows raw uppercase `locationId` (133) - drops locationId raw IDs and the default.
- Status badge 10px (181).
- Stream errors have no branch, so a failed stream renders "No Events Yet" (65-78). Good: loading/empty states, clean rows.

**Create event sheet - `user/events/widgets/create_event_sheet.dart`**
- Hardcoded defaults shown as if meaningful: title `'$city $eventType'`, 250 guests, ₹15,00,000 budget, 5-city list, 6 services, 'Corporate Summit' (54, 61-87, 92-107).
- Raw `$e` snackbar (200-206); budget accepts negative numbers (455-460).
- Calls `Navigator.pop` then `context.push` on the same context (197-198) right after pop - fragile routing.
- No confirm on dismissing a half-filled sheet. Good: validation, date bounds, loading, theme tokens.

**Event detail - `user/events/screens/event_detail_screen.dart`** (recently redesigned)
- Workflow load errors are swallowed silently (99-101), so the Floorplan tab shows "No floorplan yet" even when loading failed - add error/retry distinction.
- Contract row shows a truncated raw booking ID (1482); client summary uses raw `locationId.toUpperCase()` (1710) unlike the humanized header.
- "View Paid Receipt" actually opens the checkout route (1900-1901, 1942-1944) - check/rename action.
- 11-11.5px text in tabs/detail rows (292, 763-829, 1105, 1136, 1764); fixed 600/460px floorplan viewer (1172); bookings error has no retry action (1395-1399).
- Good: honest overview/spec empty states, humanized header, real artifacts or honest "No floorplan yet", responsive BOM header, refresh/retry states.

### 6.3 Catalog

**Venue listing - `user/catalog/screens/venue_listing_screen.dart`**
- P0/P1 copy: eyebrow hardcodes "CAD layouts, load ratings, NBC 2016 safety clearances" (76) - unverified/technical jargon.
- Empty state says "adjust your filters" but this page has no filters (139); verified indicator is a colour-only dot without label/semantics (275-285); fixed `mainAxisExtent: 304` (167) may clip at large text scale.
- Good: loading/error/empty states, image fallback, INR formatting, load-more.

**Venue detail - `user/catalog/screens/venue_detail_screen.dart`**
- P0 fabricated data: rating "4.9" (229), "Raipur, India" fallback (634), fake experience areas (652-661), per-plate ₹2,500-4,000, 10 PM curfew, escrow/cancellation promises (345-374), generic fallback description (249). These must come from the venue doc or show "Not listed".
- Legacy visuals: hex `0xFF0D0D0F`/`0xFF121622` (62, 109, 127), remote images without `errorBuilder` (64, 440), 11px text, `GestureDetector` tabs (177).
- Good: loading/error/not-found states, sign-in guard, empty gallery, enquiry flow.

**Vendor listing - `user/catalog/screens/vendor_listing_screen.dart`**
- Empty state mentions non-existent filters (190); raw category fallback `'PRODUCTION'` (248-250); verified indicator is a colour-only dot (315-325); doesn't show category names.
- Good: loading/error/empty, INR format, image fallback.

**Vendor detail - `user/catalog/screens/vendor_detail_screen.dart`**
- P0 fabricated/incorrect: shows "Eventology Verified Merchant" even when `vendor.verified` is false (356-410); hardcoded 4.9 rating and "120+ Gigs Done" (567-570); generic fake description/highlights/capabilities/escrow claims (226, 243-254, 281-292, 401-418).
- Legacy visuals: hex values (100, 118, 375, 385, 392), 11px metrics (619), fixed 480px hero, `GestureDetector` tabs (168).
- Good: loading/error/not-found, empty portfolio, sign-in guard.

**Manual enquiry sheet - `user/catalog/widgets/manual_enquiry_sheet.dart`**
- Uses `serviceIds.first` arbitrarily as `serviceId` (196-198) and `eventId: ''` sentinel (193).
- Does not validate guest count against venue capacity (hint only, 478); no rate limiting beyond `_isSubmitting`.
- Good: date validation, friendly errors, sign-in guard, accessibility keys, 46px+ targets.

### 6.4 Profile & partner onboarding

**Become a partner - `user/profile/become_vendor_screen.dart`**
- P0/P1 fake fallbacks: hardcoded category/location lists (134-158) and prefilled production defaults (power 15, crew 6, setup 4, strike 2, spare policy text, base price 25000) (55-62) shown as if real defaults.
- Raw exception snackbar `Submission Error: $e` (279-286); jargon toast "Institutional Application Submitted! Under KYC verification." (273).
- No review/confirm step before final submit; weak format checks (PAN length only 419, IFSC length only 558); hex literals `0xFF0D0D0F` (297, 305).
- Good: per-step validation, account-password confirmation, explicit checkbox, loading state, existing-vendor redirect, controller disposal.

**Account - `user/profile/user_profile_view.dart`** (recently redesigned)
- "Live run of show" jargon (195); signed-out view still shows account-only shortcuts; error-coloured sign-out button uses black text (58) - check contrast.
- Good: sign-out confirm, clean grouped sections, responsive, token-only colors, readable type.

**Messaging channels - `user/whatsapp/whatsapp_link_screen.dart`** (recently redesigned)
- Instagram flow generates a code but never confirms/completes the link (444-535) - user has no way to know it's linked.
- Copy hardcodes "@eventology" and "15 minutes" (488); missing token sends `Bearer null` (93, 140, 183-185); shows "copied" success even if clipboard write fails (216-220).
- Good: loading states, friendly error banners, mounted checks, test seams, MCP keys/Client Mode removed, good tap sizes.

### 6.5 Planner

**5-step planner - `user/planner/user_planner_view.dart`** (recently redesigned)
- Hardcoded defaults: 'Wedding', 'India', 'Chhattisgarh', 'Raipur', 350 guests, '₹25 Lakhs' (49, 55-57, 78, 83); location fallback (221).
- Sign-in dialog says "Your answers stay on this device" (348) but state is memory-only and lost on navigation - either persist or fix the promise.
- Guest text field accepts >5000 while slider tops out at 5000, leaving text and slider out of sync (309-330, 1307-1310).
- Photo URL field accepts any string with no validation (2078-2084); catalog stream errors are swallowed by empty `onError` handlers (118, 124) with no loading state.
- 11-11.5px text in chips/labels/URL field (1776, 2062, 2118, 2145, 2186).
- Good: validation on all steps/chip jumps/launch, sign-in gate at launch, clean responsive layout, neutral copy.

**Planner details - `user/planner/event_planner_screen.dart`**
- Loads all packages and filters client-side (65, 81-86); error view has no retry button (343-380).
- Good: loading/error/empty states, INR formatting, CTA into the AI workspace.

### 6.6 AI workspace

**AI workspace - `user/ai/screens/ai_workspace_screen.dart`** (recently redesigned)
- No loading state while `loadExistingConversation` runs, so "No plan yet" flashes first (62-66, 379-380).
- Shortlist rows (venues/vendors) are plain text, not tappable to details; capped at 4/5 with no "show more" (885-886, 998-1055).
- "Approve & continue" approves immediately without confirmation (440-462).
- Preview hints force `maxLines: 1` (2407, 2425); mini-metric labels 11.5px (2455); fixed 175px preview boxes (1766-1783).
- Good: explicit reset confirmation, sign-in gate, honest empty/awaiting states, 5 plain progress steps, overflow menu actions, friendly errors.

**Chat panel - `user/ai/widgets/agent_chat_panel.dart`**
- Controller error text shown as raw string (100-101, 494-531) with no retry/dismiss; "Request changes" sends a fixed note without asking what to change (466-469).
- Good: sign-in prompt, example prompts, question/hold notices, approval gate, 44px send button with semantics, disabled input while streaming.

**Progress tracker - `user/ai/widgets/agent_pipeline_tracker.dart`** (recently rewritten)
- Marks all steps complete when workflow status is `completed` even if node data is sparse (223-225); no failed/errored step state in the progress view.
- Good: 5 plain-language steps, compact and full responsive layouts, readable labels.

**Floating concierge - `user/ai/widgets/floating_ai_concierge.dart`** (recently rewritten)
- Desktop panel fixed height 560; mobile panel clamps but can cover the bottom nav (40-44); launcher pill below 48px target and lacks a close/reset affordance besides collapse.
- Good: launcher semantics, clear header, tooltips on icon buttons.

---

## 7. Cross-cutting themes (whole web studio)

1. **Fake defaults and claims still live on legacy pages (P0 trust).** Highest-risk examples:
   - Venue/Vendor detail: hardcoded 4.9 rating, "Raipur, India", fake areas, per-plate prices, 10 PM curfew, escrow/refund claims, "Eventology Verified Merchant" shown even when `verified == false`.
   - Live run of show / Crew station / `LiveOperationsClientService`: silent demo session on failures shown as live, fake "PDF ready" + fake SHA-256 hash and CSV snackbar instead of real exports.
   - Vendor quote submission prefills the buyer's estimate as the vendor's rate; Vendor profile shows `₹0 / per event`; Vendor dashboard always shows a verified tick; Availability falls back to 06:00 for unknown times.
   - Create event sheet and Become a partner use hardcoded guests/budget/services/categories/production capacities.
   - Admin events edit wipes other `requirements` keys; Admin services has an unguarded "Seed Initial Services"; Admin settlements invents `pay_auto_<eventId>` payment IDs.
2. **Mobile overflow and fixed sizes (P1).** Many legacy rows use non-flexible titles plus badges/buttons (vendor dashboard header, venue/vendor admin cards, customer bookings, enquiries, payments filter row, cancellation queue rows, vendor enquiries, admin packages actions). Fixed widths/heights: vendor dialogs `SizedBox(width: 500)`, `maxHeight: 720`, live ROS fixed 90px/60px columns, listing grids `mainAxisExtent` 298/304.
3. **Legacy typography and colours (P1).** 9-11px labels are common in live ROS, crew station, vendor settlements/availability/enquiries, booking checkout/cancellation dialogs, admin settlements/cancellation queue, venue/vendor details. Hardcoded hex/`Colors.*` remain concentrated in `live_run_of_show_screen.dart` (18 hex, 108 Colors), `crew_station_screen.dart` (11 hex, 51 Colors), `cancellation_dialogs.dart` (19 hex), `customer_enquiries_screen.dart`, venue/vendor detail screens, vendor dashboard/enquiries/availability/profile, `admin_cancellation_queue_tab`, `admin_recommendations`, `admin_settlements`.
4. **Raw exceptions, IDs and developer wording (P1).** Raw `snapshot.error` / `$e` strings remain on login/social auth, vendor dashboard/session/enquiries/availability/profile/settlements, customer bookings/enquiries/quotation dialog, cancellation dialogs, event detail partial, admin settlements/cancellation queue/settings. Full IDs or technical slugs shown on cancellation queue, audit logs, agent logs, AI plans, settlements, AI plans, vendor settlements/receipt 5-char IDs. Admin raw JSON views need a readable summary + expandable raw section.
5. **Confirmations (P1).** Implicit/direct destructive actions remain: admin venues (delete/suspend/activate/verify), packages (delete/activate), services (seed), notifications (delete/read-reply calls), reviews (delete), disputes (resolution save), vendor availability blackout delete, vendor decline enquiry, vendor milestone advance, crew critical alert. Some are one-tap inside a dialog (admin cancellation approve/reject/refund).
6. **Accessibility & tap targets (P2).** Bare `GestureDetector` tabs/chips (vendor enquiries, venue detail, vendor detail, user shell, signup toggle, vendor settlement filter); missing tooltips on icon buttons across admin/notifications/reviews/venues/services/packages/profile/auth; desktop vendor rail lacks Semantics; sub-tab pills 36px, several filter chips 36px, admin rail ~42px; color-only verified dots on listings.
7. **Test drift (P1 before changing copy).** Existing widget tests pin exact labels/keys on:
   - `booking_checkout_test.dart` (booking checkout/customer bookings)
   - `cancellation_refund_test.dart` (cancellations/customer bookings)
   - `event_procurement_test.dart` (old procurement copy mock-ups)
   - `vendor_rfq_inbox_test.dart` (updated by us: 'Quote requests', 'Requests (3)', 'Open requests', 'Quotes sent', 'Jobs won', "Couldn't load quote requests")
   - `vendor_availability_test.dart`, `vendor_fulfillment_test.dart`, `vendor_settlement_ledger_test.dart`, `live_run_of_show_screen_test.dart`, `curfew_and_export_test.dart`, `crew_station_screen_test.dart`
   - `admin_enquiry_dialog_test.dart`, `admin_settlements_tab_test.dart`.
   Update tests in the same change as any copy/flow change. Flutter widget tests could not be run on this machine (Dart VM OOM); they must run in CI or a larger machine before accepting copy changes.
8. **Already good / do not regress:** redesigned Home, Planner, Event Detail, AI workspace, Admin console shell, Procurement, Messaging channels, Profile, Vendor shell, plus the Admin Vendors/Bookings/Allocations/Events/Enquiries/Users cards and shared `AdminFilterBar`/confirm dialog. Keep their honest states, responsive layouts and tokens.

---

## 8. Suggested fix order (what to do next)

**Batch 1 - P0 trust and money/data correctness**
1. Venue/Vendor detail screens: read all values from the real venue/vendor doc; blank "Not listed"/"Price on request"; verification badge only when verified; remove fabricated ratings/areas/curfew/escrow claims.
2. Live ops honesty: in `LiveOperationsClientService`, either return real API data or explicitly return a demo session flagged `isDemo: true`; show a "Demo preview - not connected to live show" banner; make CSV/PDF exports produce real files or remove the fake success dialogs/hash; stop defaulting missing telemetry to CHECKED_IN.
3. Vendor quote submission: start item rates blank (or clearly "Your rate"), never send buyer estimate as vendor's rate; fix Vendor dashboard "always verified" tick and `₹0.0L` defaults; Vendor profile `₹0 / per event` -> "Price on request" and fix base price field unit mismatch; Availability unknown time -> show "Select time" not 06:00.
4. Payments & cancellations: hide test/sandbox payment UI from production customer flows (or gate behind debug/test flag); fix cancellation/checkout raw policy jargon; check refund/milestone messaging before changing test-locked copy. Admin events edit preserve `requirements`; Admin services seed behind explicit confirm and guard; remove fake `pay_auto_...` fallback.
5. Create event sheet / Become a partner: replace hardcoded defaults with empty fields/hints or real catalog data.

**Batch 2 - P1 legacy screen redesigns**
6. Booking checkout + customer bookings + cancellation dialogs + customer enquiries + quotation dialog (tokens/typography/overflow/IDs/errors + update tests).
7. Vendor dashboard, enquiries, bookings, settlements, availability, profile, RFQ card/dialog + session wrapper (responsive cards, plain copy, confirmations, no raw IDs/exceptions, update tests).
8. Live run of show + crew station full visual pass (tokens, typography, responsive, real exports).
9. Admin remaining risky tabs: venues (confirm + actions), services (seed guard + layout), packages (confirm + actions), locations, payments (filter bar), cancellation queue (confirm + tokens), settlements (jargon while keeping test copy), disputes/reviews/notifications/settings/audit/agent/AI plans (hide raw JSON/IDs behind expandable details). Delete or mount `AdminAiRecommendationsTab`.
10. Catalog listing/detail screens + auth/shell/events/planner/AI polish: detail real data (Batch 1), listing copy, account/saved short cuts, raw errors, guest slider sync, AI approve confirm, shortlist links, loading state on workspace load.

**Batch 3 - P2 polish and test sync**
11. Global typography/tap-target pass (>=12px labels, 44-48px targets, Semantics on GestureDetectors, tooltips on icon buttons).
12. Token sweep for remaining hex/`withOpacity`.
13. Update stale widget tests, add tests for new states/confirmations, run full `flutter test` in CI.
14. Rebuild Flutter web + redeploy; Android APK later when a machine with enough RAM is available.

---

*Prepared 23 Dec 2026 from the current code tree. No code was changed in this audit.*