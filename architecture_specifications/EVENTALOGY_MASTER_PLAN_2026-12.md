# Eventalogy Master Plan (confirmed 24 Dec 2026)

## Confirmed decisions
- Brand spelling: **EVENTALOGY** everywhere visible; full rename across website, apps, backend strings, docs and tests where safe. Keep cloud deployment IDs/keys working.
- Remove unverified written claims and AI-written marketing text from website/app. Keep all AI planning agents.
- One **Partner Android app** for vendors + venues only (web optional; Android mandatory).
- Separate **Customer Android app** for clients + admins, plus **Customer/Admin web app**.
- **One admin approval** approves both the AI plan and its inquiries. No inquiry or lead may reach a venue/vendor before that approval.
- Venue/vendor cards only allow **Add to plan** and **Add to shortlist**. No direct inquiry or WhatsApp lead buttons.
- **First-party analytics** across website, apps and backend, with consent banner, updated privacy policy, and one admin analytics dashboard. No external analytics dependency required.
- Room plans: ask **length, width and height first**, then allow 2–4 photos for a draft estimate; user must confirm/correct dimensions before saving. Venues use stored dimensions with manual override.
- Improve the 5-step planner questions: clearer wording, logical order, fewer confusing prompts.
- Hold for now: payments, APK/release builds, hosting moves, and Email/FCM/WhatsApp/Instagram credentials.

## Delivery order
1. Plan approval gate + shortlist + admin approval dashboard + remove direct lead buttons.
2. Brand rename + minimal copy cleanup + planner wording/location UX + UI pass.
3. First-party analytics (website + Flutter + backend) + consent/privacy + admin analytics dashboard.
4. Split Android targets: partner app (vendors/venues) and customer/admin app; keep one codebase where practical.
5. Room measurement-first + 2–4 photos draft estimate flow.
6. Agent quality loop + security review + tests + builds/deploy checks.

## Status (updated 24 Dec 2026)
- [x] Phase 1 — approval gate and flow (backend + app + website).
  - Backend: `plan_approvals` + single admin approval dispatches enquiries/notifications/audit; `shortlist` API; no client enquiry writes (Firestore rules).
  - AI chat approval now submits for admin review (`PlanApprovalService.submitFromState`); orchestrator ends instead of running booking agent.
  - App: venue/vendor details show **Add to plan** + **Add to shortlist**; manual direct-enquiry sheet removed; My Plan Approvals + Shortlist screens; Admin "Plan approvals" tab.
  - Website: browse/detail/packages WhatsApp lead buttons replaced with shortlist; Plan modal drops WhatsApp fallback; `/shortlist` page added (browser-local shortlist).
- [x] Phase 2 — brand rename + planner wording + copy cleanup started.
  - Eventology -> Eventalogy in website, app, backend visible strings; app web manifest/title updated.
  - 5-step planner titles/helpers rewritten; step order remains Event -> Location & room -> Date & guests -> Budget -> Services.
  - Website public copy already largely honest; WhatsApp lead CTAs removed from listing flow. Remaining deep-copy audit can continue.
- [x] Phase 3 — analytics, consent and dashboard.
  - Backend analytics ingest + admin summary API (`/api/analytics/events`, `/api/analytics/admin/summary`), `analytics_events` backend-only.
  - Website first-party tracker replaces PostHog loader; consent banner; automatic page_view + ui_click; privacy policy section 14 added.
  - App `AnalyticsService` with consent overlay; GoRouter screen tracking + shortlist/plan events; Admin "Analytics" tab.
  - Note: Android consent is session-scoped (in-memory store) until persistent storage is added; web uses localStorage.
- [x] Phase 4 - app variant split + true Android flavors (customer `com.eventology_app`, partner `com.eventology_app.partner`), separate Firebase Android apps, debug/release APK + AAB built (release files debug-signed until keystore supplied).
  - `lib/main_partner.dart` / `--dart-define=PARTNER_APP=true` = Partner app (vendors/venues only).
  - Customer build = clients + admins only; vendor accounts redirected to `/partner-required`.
  - Separate Play/App Store package IDs and store listings need Firebase console/Play access (blocked).
- [x] Phase 5 — measurement-first room draft + non-rectangular room support (partial).
  - Backend `/api/design/room-estimate` validates user-entered length/width/height first + 2–4 photos, supports rectangle or L-shape notch, returns draft requiring confirmation.
  - Planner custom-space form adds Rectangle / L-shaped room and notch width/depth; passes via `customSpace`.
  - Design planner supports `room.shape = "l_shape"` with `notch` (north-east cut-out), subtracts notch from area, keeps initial layout in main rectangle.
  - Done: image picker on Android/iOS/web, design studio 2-4 photo draft + confirm flow, 2D canvas L-shape notch drawing, backend notch validation, hash share links.
  - Pending: photoreal equipment/CAD/3D improvements.
- [x] Phase 6 — agents, security tests (in progress).
  - Intake prompt rewritten to ask facts in a clear fixed order and avoid vague vibe questions.
  - Security rules tests added (no direct enquiry writes, shortlists/approvals/analytics denied to clients).
  - Pending: full security penetration pass, additional route-level tests, bug bounty style checks.

## Still blocked / needs user
- Separate store app IDs/Play listings need Firebase Console/Play access.
- Email/FCM/WhatsApp/Instagram credentials.
- Payments/payouts credentials and policy approval.
- Signed release APK/AAB and Play upload.
- Live authenticated click-through test accounts.

## Deployment (24 Dec 2026)
- Deployed: Firestore rules, backend (`e3fd2fa`), website marketing pages and rebuilt Flutter web studio (`ffdd33c`). Live smoke passed.
