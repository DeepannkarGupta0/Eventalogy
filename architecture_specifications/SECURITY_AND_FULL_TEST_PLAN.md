# Eventology Hardening & Full Vendor / Client Test Plan

**Date:** 23 Dec 2026  
**Status:** Plan for approval — no application changes made yet.  
**Scope:** Eventology backend (`eventology_backend`), Flutter web/app (`eventology_app`), tests, deployment and vendor/customer/admin security.

---

## 1. Goal

1. Close the remaining functional gaps from the Space Planning build.
2. Fully test the **customer**, **vendor** and **admin** flows — web + shared Android code.
3. Audit and fix security vulnerabilities across new and existing endpoints, Firestore access, file imports, exports and frontend route guards.
4. Produce verified evidence: automated tests, full build checks, live smoke checks and a short security report.

**Rule:** Fixes are small, explicit and covered by regression tests. No silent failures, no fake test data in production, no unverified security claims.

---

## 2. Remaining Functional Gaps to Close

### A. Spec-sheet reader — real PDF/image support
- Accept admin-only file upload (base64 or multipart) with:
  - size limit (e.g. 5 MB), strict MIME + magic-byte allowlist (`pdf`, `png`, `jpeg`, `webp`), filename sanitization, no external URL fetching (prevents SSRF).
  - PDF text extraction for text-based PDFs.
  - Image/scanned-PDF vision extraction through the existing LLM provider when configured (structured JSON output, strict schema validation).
  - Deterministic text extractor as fallback.
- Missing required fields are returned explicitly, never guessed.
- Every extraction creates `source: ai_draft`, `verified: false`, `active: false`; admin must confirm.
- Tests: text, PDF, invalid MIME, oversize, malformed base64, prompt-injection attempt in spec text (must not change system rules), provider failure fallback.

### B. Chat agents → Space Planner tools
- Add scoped LangGraph tools/actions:
  - `create_space_plan_draft` (calls deterministic planner; draft, not booked)
  - `get_space_plan_summary` (owner only; safety/critique summary)
  - `suggest_space_plan_edits` (calls AI review bridge; no geometry mutation)
- Enforce `userId`/ownership from auth context; never accept arbitrary owner IDs from model/tool input.
- No auto-booking, payment or approval bypass from chat. Edits requiring geometry changes must happen through the validated Space Planner revise API.
- Tests with mocked LLM tool calls + invalid/foreign IDs.

### C. Logistics / technical-review integration
- Map saved plan into existing CPM/logistics + Run-of-Show draft data (no invented venue curfews; mark assumptions).
- When safety screening reports errors or open-ground/rigging cautions, create/link a technical-review item through existing engineering review service; still requires qualified human review.
- Mark downstream artifacts stale on plan revision (existing stale flags).
- Tests for linked creation, ownership, stale invalidation, no auto-approval.

### D. Android native validation
- Retry debug APK build with constrained Gradle settings (lower `-Xmx`, `--no-daemon`, single worker) to fit host memory.
- If host paging-file limit still blocks Gradle, state it clearly with exact error and keep shared-Flutter web/widget verification; do not claim APK is built.
- Add Android smoke checklist for vendor/client screens.

---

## 3. Security Audit — Customer, Vendor, Admin

### 3.1 Authorization matrix (automated tests)
Test every relevant route as: **guest, customer A, customer B, vendor A, vendor B, service admin/reviewer, full admin**.

- Cross-owner plan read / revise / history / restore / export / delete / feedback / AI review → must be 403/404.
- Vendor gear list/edit/delete/import: only own items; cross-vendor → 403; approved/admin item → 409 locked; cannot self-verify or self-activate.
- Customer catalog `/api/design/equipment` and `/kits`: verified + active only; no unverified vendor drafts / ai drafts / admin config leakage.
- Admin routes: `/api/admin/equipment*`, kits, spec-draft, evaluation, feedback summary → admin only; verify role-claim/suspended-role handling.
- Public routes: only intended public data; no email/phone/vendor private fields/technical internals leakage.
- Analytics/evaluation endpoints: admin only; feedback stored only against valid owned designs.
- Verify vendor suspension/status affects access if existing auth supports it.

### 3.2 Input, injection and abuse tests
- Mass assignment: client sends `verified`, `active`, `vendorId`, `source`, `ownerId`, `createdAt`, `version` → server ignores/forces safe values.
- Oversized payloads/arrays/strings/CSV rows; negative/NaN/infinite numbers; deeply nested JSON; malformed UUIDs/IDs.
- NoSQL/Firestore query injection via query/body fields; ensure typed/parameterized field usage.
- Stored XSS: plan titles/labels/venue names/equipment names rendered in SVG/PDF/DXF/GLB/Flutter → escape or sanitize every format; filenames in `Content-Disposition` safe/rebuilt server-side.
- CSV formula injection (`=`, `+`, `-`, `@` prefixes) reviewed for any CSV export; import text handled as data only.
- Prompt injection in spec-sheet text / plan labels into AI review/spec reader → system prompt boundary + schema validation + ignore tool/role instructions; never let LLM change verified/active/price/safety.
- Export abuse: huge objects/PDF/PNG generation limits, timeouts, content-type sniffing; no arbitrary local file read/path traversal.
- Rate limiting: vendor upload/import, AI review, PDF/PNG/GLB export, feedback, auth routes; add route-level limits if global limit is too loose.
- Error handling: no stack traces, secrets, Firestore internals or provider payloads in responses; structured safe error codes.

### 3.3 Data and platform
- Check Firestore security rules (if present/deployed) for new collections: `equipment_items`, `equipment_kits`, `event_designs`, `event_design_revisions`, `event_design_feedback`, `event_design_evaluation_runs`; client direct writes must be denied unless intended.
- CORS: check allowed origins; avoid wildcard in production where credentials used. Security headers and JSON/body size limits.
- Secrets: no keys in Flutter bundle/repo; verify `.env` not committed; provider keys server-only.
- Dependency audit: run `npm audit` (sharp install reported 4 vulnerabilities); patch safe high/critical findings and retest builds. Check Flutter packages for obvious advisories.
- Firebase token verification: confirm test-only unsigned token fallback is unreachable in production (`NODE_ENV !== test`), role/claims cannot be self-assigned, vendorId derived server-side.

### 3.4 Frontend (Flutter web + shared Android)
- Route guards: guest/customer/vendor/admin redirects; deep links to `/design-studio`, `/vendor/gear`, `/admin` cannot bypass role checks.
- Token handling: no token logging/printing; auth headers only to configured backend.
- No sensitive data in client logs/SnackBars; safe rendering of user/equipment text in UI.
- File picker only accepts intended CSV/spec types; client-side size checks in addition to server limits.
- Vendor UI cannot show other vendor submissions; admin-only actions hidden and server-enforced.
- Existing widget tests + new tests for vendor gear screen, route guards, planner flow, admin pending-approval badge.

---

## 4. Full Test Plan

### Backend automated
1. Full Jest suite (not just design tests) with `--runInBand`.
2. New `vendor_client_security.test.ts`: auth matrix + IDOR + mass assignment + malformed inputs + file limits + XSS/CSV/prompt-injection regressions.
3. New tests for spec file upload, chat-agent tools, logistics/review linkage.
4. `npx tsc --noEmit`.
5. Emulator/Auth integration where available; no production fake accounts.

### Flutter / app
1. `flutter analyze --no-pub` on changed/new areas.
2. `flutter test` targeted suites + new UI tests (design studio, vendor gear, admin approval, route guards).
3. `flutter build web --release --dart-define=API_URL=https://eventology-backend-kffn.onrender.com`.
4. Android debug APK attempt with constrained memory settings; document exact result.
5. Verify production bundle: backend URL present, no localhost, no secrets, new UI strings.

### Live deployment smoke (after backend + website deploy)
- `/health` 200.
- Guest/unauth: protected design/vendor/admin endpoints reject correctly.
- Public catalog/image proxy only serves intended public data.
- Verify live bundle and render studio page.
- Authenticated click-through where credentials exist; otherwise report clearly that live authenticated flow was verified by automated API tests, not manual login.

---

## 5. Execution Order

1. **Baseline** — capture current test status, git changes (leave unrelated audit files untouched), dependency audit, routes/security rule inventory.
2. **P0 security audit + fixes** — authorization, IDOR, mass assignment, upload limits, XSS/exports, CORS/rules, dependency vulnerabilities; add regression tests as each fix lands.
3. **Functional gap A** — PDF/image spec reader with safe upload handling.
4. **Functional gap B** — chat-agent planner tools (owned, draft-only, validated).
5. **Functional gap C** — logistics/technical-review linkage.
6. **Flutter hardening + tests** — UI route guards, vendor/admin/client widget tests, full web build, Android APK retry.
7. **Full test sweep + fixes** — backend all suites, Flutter tests, builds.
8. **Deploy + live smoke + report** — commit groups, push backend/website, verify live; update architecture docs, master doc and resume logs; provide security findings table (found → fixed → test) and remaining risks if any.

---

## 6. Exit Criteria

- Zero open high/critical findings from the audit; medium/low findings fixed or explicitly listed with reason/risk.
- Customer: create/open/edit/undo/restore/export/3D/feedback works; cannot access other users' or admin data.
- Vendor: submit/edit/delete drafts, CSV upload works; cannot self-verify, see other vendors or edit approved gear.
- Admin: equipment, kits, vendor approval queue, spec draft, evaluation and feedback summary work; non-admins blocked.
- Backend full tests pass; TypeScript clean.
- Flutter tests/analyzer clean for changed areas; web build succeeds; Android APK success or exact host-memory blocker recorded.
- Live backend health + website bundle verified after deployment.
- Plan/docs/resume updated; final report lists what was tested, what was fixed and what remains.

---

## 7. Decisions Confirmed by This Plan

- File uploads remain **admin-only for spec sheets**; vendor gear upload accepts CSV only (no arbitrary document parsing).
- AI can suggest and summarize but can never self-verify equipment, change prices, bypass geometry validation or auto-approve safety/bookings.
- Android work uses the shared Flutter codebase; no separate native rewrite.

---

## 8. Execution Report — 23 Dec 2026

### Fixed / implemented
- **Spec-file reader (admin only):** `POST /api/admin/equipment/spec-file-draft` with base64 validation, 5 MB limit, PDF/PNG/JPEG/WebP magic-byte checks, bounded PDF FlateDecode extraction (2 MB inflate cap, safe against decompression bombs), optional vision model for image sheets (mocked path tested), explicit 422 missing fields; drafts forced `source: ai_draft`, `verified: false`, `active: false`.
- **Admin UI:** Spec-draft dialog adds web PDF/image picker and keeps text-paste path.
- **Chat-agent tools:** owner-scoped service + LangChain tool factory (`createSpacePlanTools`) and authenticated endpoints `POST /api/design/agent/create-draft`, `GET /api/design/agent/:id/summary`, `POST /api/design/agent/:id/suggest`; owner binding ignores client-supplied ownerId; draft/suggestion only.
- **Logistics + review:** `design_operations_service.ts` generates standard CPM load-in schedule + Run-of-Show draft (explicit assumptions) and creates pending technical review holds for safety findings via `EngineeringHoldService.syncHoldsToAgentTasks`; endpoints `GET /api/design/:id/logistics-draft`, `POST /api/design/:id/sync-operations`; UI button “Queue logistics & review”. Still no auto-approval/booking.
- **Authorization/security:** vendor `resolveVendorId` now verifies vendor profile exists, belongs to the account, and blocks suspended/inactive/disabled/rejected statuses; cross-vendor and claim-spoofing attempts return 403; approved/admin items still locked. CSV import neutralises spreadsheet formula triggers and caps rows at 500. DXF text strips angle brackets/newlines. Planner caps layouts at 2,000 placed objects. New per-route rate limiters for plan previews/edits/restores/exports/feedback/AI review/vendor imports/admin uploads. Explicit Firestore default-deny entries added for all new collections (client direct access remains denied).
- **Dependencies:** `npm audit fix` upgraded vulnerable transitive packages; `npm audit --omit=dev` reports **0 vulnerabilities**.
- **Android build memory fix:** Android Gradle Plugin bumped to 9.1.1; `android/gradle.properties` Gradle heap reduced from 8 GB/4 GB metaspace to 2 GB/1 GB with parallel disabled and 2 workers to fit host memory.

### Tests run
- Backend design + security regressions: **planner/routes/security suites pass** (including new spec-file uploads, bad magic/base64, prompt injection, SVG/DXF XSS escaping, decompression bomb, rate limiter, vendor suspension/spoofing, CSV formula injection, agent tool ownership, logistics/review sync).
- **Full backend Jest (non-emulator):** **63 suites / 732 tests passed**.
- **Emulator suites with real local Firebase Auth + Firestore emulators:** **2 suites / 37 tests passed** (`firebase_emulator_e2e.test.ts`, `availability_reconciliation_emulator.test.ts`). Fixed auth middleware so the unit-test admin bypass is disabled whenever `USE_FIREBASE_EMULATOR=true`; missing tokens now correctly return 401 in emulator mode. Combined backend result: **65/65 suites, 769/769 tests pass**.
- `npx tsc --noEmit` clean.
- Flutter: `flutter analyze` no errors/warnings in changed areas; web release build succeeded; widget tests pass.
- Android debug APK: `flutter build apk --debug --no-pub` succeeded in 212.5s → `eventology_app/build/app/outputs/flutter-apk/app-debug.apk` (172 MB debug). Gradle heap reduced from 8 GB/4 GB to 2 GB/1 GB with parallel disabled and 2 workers; only future-migration warnings remain.

### Remaining risk notes
- Vision image extraction depends on configured LLM provider keys; without keys it fails closed and asks for pasted text/manual entry.
- Emulator suites now pass against real local Firebase Auth + Firestore emulators; the test-only auth bypass is disabled for emulator mode and in production.
- Existing 14-agent chat graph has secure planner tools available via authenticated tool service/factory but is not yet force-calling them on every conversational turn.

### 23 Dec 2026 - Android APK validation
- Android Gradle Plugin 9.1.1 + Gradle heap reduced to 2 GB (metaspace 1 GB, parallel off, 2 workers).
- `flutter build apk --debug --no-pub` succeeded in 212.5s → `build/app/outputs/flutter-apk/app-debug.apk`. Only non-blocking Flutter warnings about future Kotlin/plugin migrations and Android SDK XML version.

---

## 9. Whole-App Gap Pass - 23 Dec 2026

### Fixed in this pass
- **P0 demo fallback removed:** backend live ops GET/stream/export return `404 LIVE_SESSION_NOT_FOUND`; `LiveOperationsClientService` no longer creates mock/demo sessions; widget tests inject a fake service instead of relying on production demo code.
- **Seed guard:** `/api/seed` only allowed for `NODE_ENV=test|development`; deployed/staging/unset returns `403 SEED_DISABLED` (`seed_guard.ts` + test).
- **Vendor availability onboarding:** unconfigured vendor returns empty schedule + capacity 0; partial saves rejected; vendor activation blocked with `409 VENDOR_AVAILABILITY_REQUIRED`; reservations fail closed for unconfigured vendors; vendor profile stores `availabilityConfigured`.
- **Chat/planner tools:** `space_planner_agent` LangGraph node auto-invokes owner-scoped tools; sanitized structured `spacePlanRequest`; `generateConceptVisualTool` wired in planning; placeholder multi-physics outputs fail closed with `engineeringSafetyScore: null`.
- **Planner operations linkage:** sync writes event spacePlan/stagePlot/runOfShowDraft/logisticsDraft + artifact; creates Live Ops session from ROS when none exists (presest existing session); creates `draft` RFQ packages from BOM with no dispatch.
- **Admin QA:** new Admin > Space planner QA tab for golden evaluation + feedback summary; DesignApiService methods added; widget test added.
- **Spec fallback:** web-only picker notice on non-web, clipboard text paste button, scanned PDF / vision guidance.
- **Scale/state:** WhatsApp rate limit + Instagram dedupe/rate limit persisted in Firestore (`channel_guard_service.ts`) with fallback; Live Ops sessions persisted to Firestore and hydrated after restart; explicit Firestore denies added for `channel_processed_messages`, `channel_rate_limits`, `live_operations_sessions`.
- **Cleanup:** legacy `eventology_app/backend/` and unreferenced prototype packages archived under `archive/`; stale blueprint/readme notes updated.
- **UI/workflow tests:** fixed outdated test expectations to current honest copy; fixed Flutter `ListTile` inside decorated container assertion in admin cancellation queue.

### Verification
- Backend non-emulator: **66 suites / 744 tests passed** (all existing + `live_operations_no_demo`, `seed_guard`, `space_planner_chat_tools`).
- Backend emulator suites (real local Auth + Firestore emulators): **2 suites / 37 tests passed** → **68 suites / 781 tests** combined.
- `npx tsc --noEmit`: clean.
- Flutter full suite: **23 test files / 161 tests passed**; Admin QA widget test added; targeted `flutter test` and design studio test pass.
- Web release build succeeded (72.8s, no Wasm dry-run) and deployed via Vercel; live smoke checked (health 200, auth-required routes 401, `/api/seed` 403 `SEED_DISABLED`, studio bundle contains new QA/procurement features).
- Android debug APK rebuilt successfully in 141.0s → `eventology_app/build/app/outputs/flutter-apk/app-debug.apk` (204,612,741 bytes); only non-blocking future Gradle/AGP/Kotlin/SDK warnings.

### Still blocked / intentionally not claimed
- Live payouts and automated live refunds remain disabled (`payout_not_configured`) without RazorpayX/payment credentials and policy sign-off.
- Production authenticated customer/vendor/admin click-through and Firebase Console provider/domain checks need real test account credentials/console access.
- Signed Android release/AAB and iOS TestFlight need signing keys/macOS; no Play/App Store release was made.
- 3D viewer/GLB is still deterministic colored boxes (no realistic equipment models/lighting/walkthrough); rooms are rectangular only; planner sharing/comments/collaboration not built.
- Long AI graph runs remain synchronous HTTP/SSE (no external job queue/webhooks); external monitoring/alerts/cost/load-testing tooling and FCM/email notifications are not configured.

---

## 10. Second Gap Pass - 24 Dec 2026

### Added / fixed
- **Live payment adapters:** RazorpayX contact/fund-account/payout and Razorpay refund client (`payment_provider_service.ts`), env-gated fail-closed, idempotent settlement submit, missing-bank-details block, RazorpayX webhook with HMAC and payout status handling. Production never simulates refunds; dev/test simulation remains explicit. Unit + settlement service tests added.
- **Plan collaboration:** `event_design_shares` / `event_design_comments`; owner/admin create/list/revoke view/comment links; public token-gated read-only shared view and named shared comments (rate-limited, sanitized, comments never mutate geometry/BOM/safety); revoked links return 404. Flutter share dialog + public shared plan screen + tests; Firestore deny rules added.
- **3D / kits / retrieval:** equipment-aware 3D painter (round tables, chairs, LED walls, speakers, stage/truss/light/FOH distinctions), floor shadows, eye-height Walk mode with movement controls; GLB adds KHR_lights_punctual lights, camera, per-object/material metadata extras; kit placement metadata preserves grouping; AI review retrieves feedback/eval hints as non-authoritative context.
- **Durable jobs:** Firestore `agent_jobs` queue + agent job routes/executor + polling worker; completed/awaiting_approval/failed states, ownership/admin checks, large state omitted safely. Service tests added.
- **Observability:** request metrics middleware, `/api/metrics` Prometheus exposition (optional bearer/x-metrics-token), `/api/metrics/summary`, integration-configured gauges, uptime health fields, throttled `ALERT_WEBHOOK_URL` alerts; tests added.
- **Notifications:** Resend email + FCM adapters, device token register/remove, delivery-status route, procurement notification email hook; `.env.example` updated; tests added.
- **Android signing hook:** `key.properties` support + example; no keystore secret created.

### Verification
- Backend non-emulator: **71 suites / 761 tests passed**; emulator suites: **2 suites / 37 tests passed** → combined **73 suites / 798 tests**.
- `npx tsc --noEmit` clean; Flutter full suite **24 files / 164 tests passed**; changed-area analyzer clean.
- Web release build succeeded (77.1s, no Wasm dry-run) and deployed via Vercel (commit `8f6a223`); live studio bundle includes Share & comments and WALKTHROUGH strings.
- Live smoke: `/health` 200 with uptime, `/api/metrics` 200 Prometheus exposition, `/api/notifications/delivery-status` 401, `/api/design/shared/not-a-token` 404 `DESIGN_SHARE_NOT_FOUND`. Basic load smoke: 100/100 `/health` requests at concurrency 10 (p50 297ms, p95 1128ms, max 1305ms).
- Android debug APK rebuilt in 84.9s → `eventology_app/build/app/outputs/flutter-apk/app-debug.apk` (204,656,628 bytes); release signing hook prints the honest debug-fallback notice when `key.properties` is absent.

### Remaining external / scope limits
- Real live payouts/refunds need RazorpayX/Razorpay credentials + policy sign-off (mock-tested only).
- Firebase Console auth providers/domains and real authenticated click-through need credentials/console access.
- Signed release AAB/APK + iOS TestFlight need keystore/passwords/Play console and macOS/Xcode.
- Rooms remain rectangular; 3D is stylized primitive geometry not photorealistic equipment CAD; sharing is read-only + comments, not live co-editing.
- Job worker is Firestore polling inside backend process; no external Redis/queue, external monitoring/alerting service, or live email/FCM/WhatsApp/Instagram credentials configured.

---

## 11. Eventalogy Roadmap Pass 1 - 24 Dec 2026

### Added / fixed
- **Inquiry approval gate:** new `plan_approvals` queue and `PlanApprovalService`. Customer AI-plan approval now queues a pending admin approval instead of routing to booking_agent; one admin approval approves the plan and atomically dispatches `enquiries` + partner notifications + audit log, creating/attaching the event. Admin rejection blocks later approval. Admin-only role checks enforced.
- **No direct inquiries:** venue/vendor detail screens now show **Add to plan** and **Add to shortlist** only; manual enquiry sheet removed. Website browse/detail/packages WhatsApp lead buttons removed; shortlist is browser-local with a `/shortlist` page. Firestore rules deny non-admin `enquiries` creates and keep `plan_approvals`, `user_shortlists`, `analytics_events` backend-only.
- **Brand + planner wording:** visible Eventology -> Eventalogy across website, app, backend user-facing strings; app web title/manifest updated. Five-step planner titles/helpers rewritten with clearer order (event, place/room, date/guests, budget, services); AI intake prompt rewritten to ask facts in a fixed practical order. Android app label/package IDs kept stable for deployment safety; client/admin vs partner app split implemented as build entrypoints/variant (`main_partner.dart`, `--dart-define=PARTNER_APP=true`) with `/partner-required` guard (store listing IDs still need console access).
- **First-party analytics + consent:** backend `POST /api/analytics/events` (rate-limited, sanitized, no PII) + admin-only `GET /api/analytics/admin/summary`; website replaces PostHog loader with first-party tracker + consent banner + automatic page_view/ui_click; Flutter `AnalyticsService` + consent overlay + route/screen tracking + key action events; Admin > Live operations > Analytics tab; website privacy policy section 14 added and third-party analytics references removed.
- **Room measurement-first + non-rectangular:** `POST /api/design/room-estimate` requires user-entered length/width/height first and 2-4 photos, supports rectangle or L-shape notch, returns a draft requiring confirmation (photos are references, never measurements). Planner custom-space form adds Rectangle / L-shaped room + notch width/depth. Design planner accepts `room.shape = "l_shape"` with `notch` (north-east cut-out), subtracts notch area, keeps initial layout in main rectangle. Design studio adds room shape/notch fields; model parses shape/notch/photoCount.
- **Security/agent tests:** `security_rules.test.ts`, `plan_approval_gate.test.ts`, `analytics_service.test.ts`, `room_estimate.test.ts`; website App Router analytics wrapped in Suspense.

### Verification
- Backend non-emulator: **75 suites / 776 tests passed** (`npx jest --runInBand --silent --testPathIgnorePatterns emulator --forceExit`), including 4 new test files (15 new tests). `npx tsc --noEmit` clean.
- Flutter full suite: **165 tests passed**; changed-area analyzer has no errors (existing repo info/warning lints remain). New tests cover plan approval/shortlist API client and analytics consent/tracking.
- Website `npm run build` succeeded (31 pages incl. `/shortlist`); first build failed with transient Windows `spawn UNKNOWN`, immediate retry passed.
- Not re-run this pass: Firebase emulator suites (2 suites / 37 tests previously passed); emulator harness not started. Android debug/release APK was not rebuilt per user instruction to hold APK/build pushes. Nothing deployed yet this pass.

### Still blocked / not done
- Firebase Console access to deploy updated `firestore.rules` and create separate partner/customer app IDs; until rules deploy, production still uses old enquiry rule.
- Email/FCM/WhatsApp/Instagram credentials and payment/payout credentials remain pending.
- Signed APK/AAB, Play upload, live authenticated click-through, production deploy of backend/website/studio.
- Android analytics consent is session-scoped (in-memory) rather than persistent across launches; website shortlist is browser-local and not yet synced to app account.
- Photo-to-plan UI currently accepts photos in the 5-step custom-space planner (web picker) and dimensions-first draft API; Android gallery picker for the design studio and 2D canvas drawing of the L-shaped notch cut-out are not built. 3D/CAD output remains stylized primitive geometry, not photorealistic equipment models.

---

## 12. Roadmap Pass 1 Deployment - 24 Dec 2026

- **Firebase rules deployed:** `firebase deploy --only firestore:rules --project eventalogy-p1` compiled and released rules to Cloud Firestore (`firestore.rules`).
- **Commits pushed:** Eventology `main`, `fix/webapp-p0-batch1`, `eventology_system_documentation` at `e3fd2fa`; website `ui/website-redesign` at `c852caa` + studio bundle `ffdd33c`.
- **Backend deployed:** Render GitHub deployment `8813760674` for `e3fd2fa` on `eventology_system_documentation` - `eventology-backend` succeeded.
- **Website deployed:** `vercel --prod` built and aliased `https://eventology-website.vercel.app`; Flutter web studio rebuilt (`flutter build web --release --dart-define=API_URL=https://eventology-backend-kffn.onrender.com`) and copied to `public/studio` (bundle `ffdd33c`).
- **Live smoke passed:** `/health` 200 with new uptime; `/api/plan-approvals/admin` 401, `/api/analytics/admin/summary` 401, `/api/shortlist` 401, `/api/design/room-estimate` 401; `POST /api/analytics/events` with empty body returns 400 `ANALYTICS_EVENT_REQUIRED`; website `/shortlist` 200 with Eventalogy + shortlist content; `/privacy` 200 with section 14 first-party analytics; `/studio/index.html` 200 `Eventalogy Studio` with new bundle strings.
- **Not deployed/claimed:** no APK/AAB build or Play upload (held per instruction); emulator suites not re-run; Android consent still per-session; website shortlist still browser-local; Firebase Console app-ID split/store listings and external notification/payment credentials still pending.

---

## 13. Web App Load Fix + Compulsory Sign-In - 24 Dec 2026

- **Why the web app did not open:** after the studio bundle moved to `public/studio`, the Flutter `index.html` still used `<base href="/">`, so it requested `/flutter_bootstrap.js` and `/main.dart.js` from the site root (404) instead of `/studio/...`.
- **Fix:** rebuilt Flutter web with `flutter build web --release --base-href /studio/ --dart-define=API_URL=https://eventology-backend-kffn.onrender.com --no-wasm-dry-run`; switched app routing to the default hash URL strategy so routes work under `/studio/index.html` (e.g. `/studio/index.html#/login`). Removed old `usePathUrlStrategy()` from `main.dart` and `main_partner.dart`.
- **Compulsory sign-in:** `routeGuard` in `app_router.dart` now sends every unauthenticated route (home, browse, planner, AI chat, shared plan, admin, vendor, etc.) to `/login`; only `/login` and `/signup` are reachable signed-out. Guest / anonymous sign-in option, `_runGuest`, and `FirebaseAuthService.signInAsGuest()` removed. Partner and customer app variants both require sign-in.
- **Brand/copy polish:** login/splash now show `EVENTALOGY` (not `EVENTOLOGY`) and plain sign-in copy; web footer/nav/home and website Footer updated.
- **Verification:** `flutter test --no-pub` **172 tests passed** (new `compulsory_signin_test.dart` covers all routes, role redirects, partner build and no guest option); analyzer has no errors. Web build succeeded in 86.3s; Vercel production deploy aliased `https://eventology-website.vercel.app`. Browser check: `/studio/index.html?check=2#/venues` loads Flutter, redirects to `.../studio/index.html?check=2#/login`, screenshots show Eventalogy sign-in screen with no guest option. Commits: Eventology `a1f02c8` (main + `fix/webapp-p0-batch1`); website `2cb4cf1` (`ui/website-redesign`).
- **Anonymous token hardening:** `verifyFirebaseToken` now returns 401 `ANONYMOUS_SIGN_IN_DISABLED` for `firebase.sign_in_provider === "anonymous"`; Firestore `isAuthenticated()` also rejects anonymous tokens. Rules redeployed (`firebase deploy --only firestore:rules`) and backend redeployed via `eventology_system_documentation` push; health restarted and new tests pass (`anonymous_auth_rejection.test.ts`). Commit `7205700`.

---

## 14. Separate Android Apps, Room Planner Finish & Integration Plan - 24 Dec 2026

### Android split and builds
- Added true Android product flavors in `eventology_app/android/app/build.gradle.kts`:
  - `customer` = clients + admins, applicationId `com.eventology_app`, entrypoint `lib/main.dart`, label `Eventalogy`.
  - `partner` = vendors + venues, applicationId `com.eventology_app.partner`, entrypoint `lib/main_partner.dart`, label `Eventalogy Partner`.
- Created the partner Android app in Firebase project `eventalogy-p1`: package `com.eventology_app.partner`, app id `1:605358096794:android:992de5266d255429b17a23`. Flavor-specific `google-services.json` files now live under `android/app/src/customer/` and `android/app/src/partner/`.
- Added `tool/build_android_apps.ps1` build helper.
- Built final artifacts (copied under `eventology_app/dist/android-2026-12-24/`, gitignored):
  - `Eventalogy-customer-debug.apk` — 174,817,023 bytes — SHA256 `C63A6D3465B35D28F8ACB227BBD81D43783775376A045F3BC37006734D873988`
  - `Eventalogy-partner-debug.apk` — 174,817,503 bytes — SHA256 `6F49F6012FBF7AAA7220458F1DC1FBABE8E6E535EAE7FDDB73A737890D144432`
  - `Eventalogy-customer-release-debugsigned.apk` — 67,281,627 bytes — SHA256 `244EE3677BF58FC8AF083CCEF62D04802DAE1D1947CC495C45C8C1653F4EB897`
  - `Eventalogy-partner-release-debugsigned.apk` — 67,281,987 bytes — SHA256 `9B156951E2E8B32B837C150327FCD4DB90CD6CC2A4C5B7FB16FC95FBE0574205`
  - `Eventalogy-customer-release-debugsigned.aab` — 65,755,450 bytes — SHA256 `4CA7A34E968DFBD20530322262667A17E9A3F9BF2DD2B9213C47D641C2CA16CD`
  - `Eventalogy-partner-release-debugsigned.aab` — 65,757,244 bytes — SHA256 `C8448055ECDD4CF6D8DCB8AB313D9D4B9E231111D963C7C1310FC4E5A0786782`
- **Signing caveat:** release APK/AAB files use the debug signing fallback because `android/key.properties` is absent. They install/test on devices but are not Play-store ready until the upload keystore is supplied.

### Room planner finished
- Cross-platform room photo picker (`image_picker`) replaces the previous no-op Android stub; works on Android, iOS and web, resizes/compresses to 1280px/quality 60 and caps at 4-5 photos. iOS photo-library/camera descriptions added.
- Design studio adds a 2-4 room photo picker; before generating it calls `POST /api/design/room-estimate`, shows a confirm dialog with dimensions/shape/notch/area/photo count, and only then generates and saves the plan.
- 2D canvas draws the L-shaped room polygon with the north-east notch marked and clips the grid inside the usable room.
- Backend validation adds `OBJECT_IN_NOTCH` error when an object overlaps the L-shape cut-out.
- Share links updated for hash routing (`/studio/index.html#/?sharedPlan=...`) in Flutter dialog and design route response.
- Android analytics consent now persists across app restarts via `shared_preferences` (web keeps localStorage).

### Integration plan
- Added `architecture_specifications/INTEGRATIONS_PLAN_2026-12.md` with current-state table, exact credentials/env vars, webhook URLs, event → notification sync map, Razorpay live checkout gap, build order and security rules for Email/Resend, FCM, WhatsApp Cloud API, Instagram Messaging, Razorpay and RazorpayX.
- Updated `eventology_backend/.env.example` with all missing integration env keys.

### Verification
- Flutter full suite: **172 tests passed**, analyzer no errors.
- Backend `npx tsc --noEmit` clean; design/room/auth targeted suites **57 + 9 tests passed** (`design_planner`, `design_routes`, `design_room_notch`, `room_estimate`, `anonymous_auth_rejection`).
- Web studio rebuilt (84.6s, `--base-href /studio/`) and deployed via Vercel (`ce3395f` live; browser check `/studio/index.html?final=1#/venues` redirects to `#/login` and loads Flutter). Eventology commit `7d48c0b` pushed to main/fix/`eventology_system_documentation`; Render deployment `8816178851` succeeded; `/health` 200.
- Android builds all succeeded: customer debug 34.7s, partner debug 24.6s, customer release 103.4s, partner release 100.7s, customer AAB 12.2s, partner AAB 12.0s.

### Remaining / needs access
- Play Console access + upload keystore/passwords for store-signed release and upload (AABs currently debug-signed).
- Integration credentials listed in `INTEGRATIONS_PLAN_2026-12.md` (Firebase service account on Render/FCM, Resend, WhatsApp Cloud API, Instagram Messaging, Razorpay + RazorpayX).
- Flutter live Razorpay checkout window and FCM `firebase_messaging` client plugin/token-registration wiring after credentials.
- Full backend non-emulator suite and emulator suites not re-run this pass; only design/auth targeted tests were rerun after the final changes.
- Remaining product work: photorealistic equipment CAD/3D, real authenticated payment/settlement click-through.

---

## 15. Instagram Integration Pass - 24 Dec 2026

### Added / fixed
- **Messaging service:** supports `INSTAGRAM_BUSINESS_ACCOUNT_ID` as the message target (falls back to `me`), configurable `INSTAGRAM_GRAPH_VERSION` (default `v21.0`) / `INSTAGRAM_GRAPH_URL`, sanitized provider errors, validation for recipient/attachment URL, and plain-text fallback when Meta rejects quick replies.
- **Webhook hardening:** handles text, quick-reply payloads, postbacks, ignores echoes/read events, dedupes and rate-limits; image/sticker-only DMs get a clear text-only reply.
- **Agent bridge:** removed dead duplicate graph invocation path; DMs use shared `ChannelConversationService`; approval quick replies now send Approve/Reject; link tokens persist metadata; errors return a friendly DM instead of crashing.
- **Setup status:** `GET /api/instagram/status` (authenticated, booleans only) reports token/app-secret/verify-token/business-account readiness, graph version and endpoint target.
- **App connector:** Instagram card now checks status, shows linked identity + unlink button, shows an honest "not enabled yet" notice when server credentials are missing; copy no longer hardcodes an unverified handle.
- **Deep links:** all channel/studio links now use hash URLs (`/studio/index.html#/...`) via shared `studio_links.ts` helper (channel conversation, Instagram/WhatsApp messages, MCP links); fixes links broken by the hash routing change.
- **Env/docs:** `.env.example` and `INTEGRATIONS_PLAN_2026-12.md` updated with Instagram Business Account ID and graph settings.

### Verification
- Backend `tsc --noEmit` clean; `instagram_messaging_service`, `instagram_agent_bridge`, `omnichannel_identity`, `mcp_server` suites passed (31 tests).
- Flutter analyzer no errors; `studio_redesign_test.dart` passed (3 tests).
- Android artifacts were not rebuilt in this small Instagram pass (previous artifacts remain valid; next full build will include the connector UI update).

---

## 16. "Stud" Agent Name & Website MCP-Only Cleanup - 25 Dec 2026

- Renamed user-facing assistant labels to **Stud** across Flutter: app bar/tabs ("Stud"), empty chat prompt, floating launcher, planner buttons ("Stud" / "Open Stud"), error/help copy, and WhatsApp/Instagram connector messages. Backend intake prompt now introduces "Stud, Eventalogy's event planner"; concept visual artifact title is "Stud Visual Studio".
- Website no longer reveals the agent: removed all visible "AI Planner / AI assistant / Eventic / Concierge / Agentic / skill" wording; home card now **MCP Server & Connectors** with `POST /mcp` and `/api/connectors/keys`; hero preview uses neutral "Sample plan preview"; releases page renamed **MCP Server, Connector Keys & Client Configs**, only MCP server/connector packages and client configs shown; removed Agentic bundle + SKILL.md cards and public `SKILL.md`; `llms.txt` / `llms-full.txt` rewritten for MCP server + connectors only.
- Backend MCP tool `plan_event_with_agent` renamed to **`plan_event`**; catalog/server descriptions no longer mention "multi-agent"/LangGraph. `mcp_tool_registry.ts` and `mcp_server.test.ts` updated.
- Verification: Flutter analyzer clean + **172 tests passed**; backend `tsc --noEmit` clean + `mcp_server.test.ts` **8 tests passed**; website `npm run build` passed; web studio rebuilt (93.0s) and deployed via clean worktree (`cdadcde`); backend deployed (Render `9f1f65f`); live checks: `/releases` 200 no "Agentic/AI agents", homepage no "AI Planner/concierge" and MCP card present; `/.well-known/mcp.json` has `plan_event` and no `plan_event_with_agent`/`multi-agent`; dynamic backend health 200. Android artifacts not rebuilt this pass (new "Stud" labels appear in web now; rebuild APK/AAB next build).
- Note: other uncommitted website files from another process were left untouched and not included in the deploy worktree.
