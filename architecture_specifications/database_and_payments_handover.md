# Eventology Database, Security Rules & Razorpay Payments Handover

> **Firebase Project:** `eventalogy-p1` (`.firebaserc`)  
> **Named Firestore Database:** `user-data` (NOT `(default)`)  
> **Last Verified & Deployed:** `firebase deploy --only firestore:rules,firestore:indexes --project eventalogy-p1`

---

## 1. Database Architecture & Connection Points

Eventology uses **Cloud Firestore** on the **`user-data`** named database across both the Flutter client and the Node.js/TypeScript backend:

* **Flutter Client:** [`FirestoreConfig.instance`](file:///d:/Projects/Eventology/eventology_app/lib/core/firebase/firestore_config.dart) connects via `FirebaseFirestore.instanceFor(app: Firebase.app(), databaseId: 'user-data')`, with `persistenceEnabled: true` and `Settings.CACHE_SIZE_UNLIMITED` configured at startup in [`main.dart`](file:///d:/Projects/Eventology/eventology_app/lib/main.dart).
* **Node.js Backend:** [`db`](file:///d:/Projects/Eventology/eventology_backend/src/config/firebase.ts) connects via `getFirestore("user-data")` using Firebase Admin SDK.
* **Firebase CLI Config:** [`firebase.json`](file:///d:/Projects/Eventology/firebase.json) explicitly targets `"database": "user-data"` for `eventology_app/firestore.rules` and `eventology_app/firestore.indexes.json`.
* **LangGraph State Checkpointing:** Persisted in Firestore under `_agent_checkpoints/{thread_id}/checkpoints/{checkpoint_id}` and `_agent_checkpoints/{thread_id}/writes/{task_id}_{idx}` via [`FirestoreCheckpointer`](file:///d:/Projects/Eventology/eventology_backend/src/services/firestore_checkpointer.ts).

---

## 2. Collections & Dual-Path Data Flow

### Master & Catalog Collections
* `users`, `venues`, `vendors`, `services`, `packages`, `categories`, `eventTypes`, `locations`, `venueTypes`
* Authenticated clients can read catalogs; only `admin` can write master catalogs (`users` supports self-create with `role == 'user'` and guarded self-update; `vendors` supports self-registration as `pending` / `verified == false` and guarded profile updates).

### Transaction, Procurement & Financial Collections
* `events`, `enquiries`, `rfqs`, `vendor_rfqs`, `rfq_batches`, `quotations`, `bookings`, `allocations`, `payments`, `settlements`, `financial_settlements`, `reviews`, `disputes`, `cancellation_requests`, `reservations`, `vendor_availability`

### System, AI Agent & Omnichannel Collections
* `notifications`, `audit_logs`, `settings`, `agent_workflows`, `_agent_checkpoints`, `agent_checkpoints`, `agent_checkpoint_writes`, `agent_logs`, `agent_tasks`, `ai_plans`, `ai_recommendations`, `production_knowledge_units`, `engineering_reviewers`, `system_probes`
* Omnichannel: `whatsapp_identities`, `whatsapp_processed_messages`, `instagram_identities`, `instagram_processed_messages`, `channel_conversations`, `channel_identities`, `channel_link_tokens`, `user_channel_identities`, `connector_keys`

### Dual-Path Flow
1. **Direct Client-to-Firestore (`eventology_app/lib/services/firestore/*_repository.dart`):**
   * Used for real-time streams (`limit = 100` defaults; `locations` `limit = 1000` for 724+ cities) and guarded owner writes (`users`, `events`, `enquiries`, `vendors` profile fields via `updateVendorProfileFields`).
   * All 22 Flutter models use shared safe parsers in [`firestore_parsers.dart`](file:///d:/Projects/Eventology/eventology_app/lib/core/database/firestore_parsers.dart) to handle mixed Timestamp/ISO-string and numeric-string payloads without runtime `TypeError`s.
2. **Client → Express Backend (`eventology_backend`) → Firestore Admin SDK:**
   * All sensitive, financial, multi-step, and AI operations route through authenticated Express endpoints (`/api/agent`, `/api/quotations`, `/api/payments`, `/api/settlements`, `/api/rfq`, `/api/fulfillment`, `/api/cancellations`, `/api/availability`, `/api/whatsapp`, `/api/instagram`).
   * Auth middleware ([`auth.ts`](file:///d:/Projects/Eventology/eventology_backend/src/middleware/auth.ts)) verifies Firebase ID tokens and caches `users/{uid}` role/vendorId fallback lookups in a 60s TTL in-memory cache (`userRoleCache`).

---

## 3. Security Rules & Composite Indexes

* **Rules ([`firestore.rules`](file:///d:/Projects/Eventology/eventology_app/firestore.rules)):**
  * Role checks (`isAdmin()`, `isVendor()`) read Firebase Auth custom claims (`request.auth.token.role`).
  * Vendor ownership lookups in `enquiries` and `bookings` guard `exists(...)` before `get(...)`.
  * Financial/internal collections (`bookings` create, `quotations`, `payments`, `settlements`, `financial_settlements`, `agent_workflows`, `_agent_checkpoints`, `agent_logs`, `ai_plans`, `ai_recommendations`, `channel_conversations`, `connector_keys`, `whatsapp_*`, `instagram_*`) lock client writes (`allow write: if false`).
  * `audit_logs` are immutable (`allow update, delete: if false`).
  * Default-deny catch-all at the bottom blocks undeclared collections.
* **Composite Indexes ([`firestore.indexes.json`](file:///d:/Projects/Eventology/eventology_app/firestore.indexes.json)):**
  * Contains **50 composite indexes** deployed to `user-data`, covering `enquiries`, `rfqs`, `vendor_rfqs`, `quotations`, `bookings`, `allocations`, `reservations`, `payments`, `settlements`, `venues`, `vendors`, `services`, `categories`, `packages`, `notifications`, `agent_tasks`, `agent_workflows`, and `channel_conversations`.

---

## 4. Razorpay Payment & Escrow Pipeline

* **Backend Service & Routes:** [`razorpay_service.ts`](file:///d:/Projects/Eventology/eventology_backend/src/services/razorpay_service.ts) and [`payment_routes.ts`](file:///d:/Projects/Eventology/eventology_backend/src/api/payment_routes.ts)
* **Flutter Client:** [`payment_api_service.dart`](file:///d:/Projects/Eventology/eventology_app/lib/services/payment_api_service.dart)
* **End-to-End Flow:**
  1. `POST /api/payments/create-order` derives the payable amount strictly server-side from `bookings` or `events` (supporting `full`, `deposit_25`, `pre_event_50`, and `completion_25` milestone tranches), enforces idempotency scoped by `metadata.milestoneTranche`, creates the Razorpay order, writes a `pending` doc to `payments`, and returns `{ orderId, paymentId, amount, currency, keyId, isExisting, isTestMode }`.
  2. Client completes checkout and calls `POST /api/payments/verify` (HMAC-SHA256 verified with `crypto.timingSafeEqual`).
  3. Razorpay webhooks hit `POST /api/payments/webhook` (raw-body HMAC-SHA256 verified against `RAZORPAY_WEBHOOK_SECRET`), handling `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, and `payment.refunded`.
  4. All Firestore state transitions (`handlePaymentSuccess`, `handlePaymentFailure`, `handlePaymentRefund`) execute all `transaction.get(...)` reads before any `transaction.update(...)` writes. Partial tranches (`deposit_25`, `pre_event_50`) mark `paymentStatus: "partial"` and append to `paidMilestones`, while `full` / `completion_25` mark `"paid"`.
* **Environment Variables (`eventology_backend/.env`):**
  * `RAZORPAY_KEY_ID` (Test key configured; swap to `rzp_live_...` for production)
  * `RAZORPAY_KEY_SECRET` (never falls back to test secret when `NODE_ENV === "production"`)
  * `RAZORPAY_WEBHOOK_SECRET` (configure matching secret on `https://<backend-domain>/api/payments/webhook` in Razorpay Dashboard)

---

## 5. Verification & Performance Summary

* **Performance Optimizations Applied:**
  * Auth middleware 60s role cache (`auth.ts`)
  * Parallelized `getEligibleAllocations` with request-scoped deduplication caches (`settlement_service.ts`)
  * Firestore offline persistence & unlimited cache (`firestore_config.dart`, `main.dart`)
  * Bounded repository streams (`limit = 100` defaults) and `Future.wait` parallel master-data loading across admin/vendor dialogs
* **Verification Scripts (`eventology_backend/src/scripts/verify*.ts`):**
  * Unified via [`verifyHelper.ts`](file:///d:/Projects/Eventology/eventology_backend/src/scripts/verifyHelper.ts) to target `'user-data'` using `.env` credentials and fail loudly (`exit 1`) on schema/count errors.
* **Verified Test Runs:**
  * Live Razorpay Test API + `user-data` Firestore E2E check passed (real test order creation, idempotency, signature verification, partial milestone update, cleanup).
  * Backend `npx tsc --noEmit` (0 errors) and 17 targeted Jest suites (**307/307 tests passed**).
  * Flutter `flutter analyze --no-pub lib` (0 errors, 0 warnings) and `flutter test --no-pub` (**153/153 tests passed**).
