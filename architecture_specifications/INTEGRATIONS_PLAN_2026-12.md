# Eventalogy Integrations & Sync Plan (24 Dec 2026)

This plan covers **Email, FCM push, WhatsApp, Instagram and Razorpay/RazorpayX** for the Eventalogy backend, Flutter web/Android client and admin console. Adapters already exist for most backend pieces; the sections below list exactly what is already built, what still needs credentials, and what code remains after credentials are supplied.

## 1. Current state

| Area | Already in code | Still needed |
|---|---|---|
| Email | `notification_delivery_service.ts` (Resend HTTP API, fail-closed when `RESEND_API_KEY` missing), `/api/notifications/delivery-status` | Resend API key + verified sender/domain; wire event triggers (plan submitted/approved/rejected, enquiries, quotes, payments) to email/push delivery |
| FCM push | Backend `sendPushToTokens` via Firebase Admin `getMessaging()`, device-token routes (`POST/DELETE /api/notifications/device-token`), `FIREBASE_SERVICE_ACCOUNT` on Render | Flutter `firebase_messaging` plugin + token registration call after sign-in, foreground/background handlers, Android 13 notification permission, iOS APNs setup |
| WhatsApp | Cloud API send helper, `/api/whatsapp/webhook` (HMAC verified), linking flow (`/api/whatsapp/link`, `/api/whatsapp/initiate-link`), LangGraph agent bridge, Firestore rate-limit/dedupe | Meta WhatsApp Business app, phone number id, permanent access token, app secret, verify token; webhook subscription; approved templates for out-of-window notifications |
| Instagram | `/api/instagram/webhook` (Meta signature verified), DM agent bridge, media/text reply helpers, linking helpers | Meta app with Instagram messaging permissions, Professional IG account linked to a Page, page access token, app secret, verify token; webhook subscription |
| Razorpay payments | Backend order create/verify routes, payment webhook handler, RazorpayX payout adapter (fail-closed), RazorpayX webhook, refund adapter + cancellation path, observability status flags | Live/test Razorpay keys + webhook secrets, RazorpayX keys/source account; **live client checkout is not in Flutter yet** (booking checkout currently refuses production payment and only shows a sandbox preview) |
| Admin/status sync | `/api/notifications/delivery-status` reports configured channels; payment/settlement admin tabs and observability flags exist | Unified notification dispatch on key events, channel delivery logs visible in admin, end-to-end sync tests with real credentials |

## 2. Access & credentials to provide (end of project)

Store these in Render environment variables (backend) and local `.env` only — never commit them. Values marked *user-provided* are the only things blocked externally.

### Firebase / FCM
- Project `eventalogy-p1` Console access or invite for `info.eventalogyint@gmail.com` (already used by CLI).
- `FIREBASE_SERVICE_ACCOUNT` — Firebase service account JSON (single-line) for Render (currently required for FCM and Firestore checkpointer).
- Confirm Auth providers enabled and web domains allowed (`eventology-website.vercel.app`, custom domains).
- For iOS push later: APNs auth key + Key ID + Team ID.

### Email (Resend)
- `RESEND_API_KEY`
- `NOTIFICATION_EMAIL_FROM` (e.g. `Eventalogy <notifications@yourdomain>`)
- Verified sending domain (SPF/DKIM) in Resend.

### WhatsApp (Meta WhatsApp Cloud API)
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_ACCESS_TOKEN` (System User permanent token)
- `WHATSAPP_APP_SECRET`
- `WHATSAPP_VERIFY_TOKEN` (any strong random string we agree on)
- WhatsApp Business Account with a verified display name and at least one approved template for proactive messages.
- Webhook URL to configure in Meta: `https://eventology-backend-kffn.onrender.com/api/whatsapp/webhook` (subscribe `messages`).

### Instagram Messaging
- `INSTAGRAM_PAGE_ACCESS_TOKEN` (or `META_PAGE_ACCESS_TOKEN`)
- `INSTAGRAM_BUSINESS_ACCOUNT_ID` (IG Business Account ID used as messaging target; distinguishes the account from the linked Facebook Page)
- `INSTAGRAM_APP_SECRET` (or `META_APP_SECRET`)
- `INSTAGRAM_VERIFY_TOKEN` (random string)
- `INSTAGRAM_GRAPH_VERSION` (default `v21.0`) and optional `INSTAGRAM_GRAPH_URL` override.
- Instagram Professional account linked to the Facebook Page; Meta app permissions `instagram_basic`, `instagram_manage_messages`, `pages_show_list`, `pages_manage_metadata`.
- Webhook URL: `https://eventology-backend-kffn.onrender.com/api/instagram/webhook`.

### Razorpay / RazorpayX
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `RAZORPAY_PAYOUT_KEY_ID`, `RAZORPAY_PAYOUT_KEY_SECRET`, `RAZORPAYX_SOURCE_ACCOUNT_NUMBER`, `RAZORPAYX_WEBHOOK_SECRET`, `RAZORPAYX_PAYOUT_MODE` (IMPS/NEFT/RTGS/UPI)
- Razorpay webhook URLs:
  - Payments: `https://eventology-backend-kffn.onrender.com/api/payments/webhook` (events: `payment.captured`, `payment.failed`, `refund.processed`)
  - RazorpayX: `https://eventology-backend-kffn.onrender.com/api/settlements/webhook/razorpayx`
- Business KYC/KYB completed for RazorpayX payouts; settlement bank account verified.

### Store / Android
- Play Console access (for upload/AAB), upload keystore `.jks` + `key.properties` passwords, or Play App Signing setup.
- (Optional) Vercel/Render tokens if you want automated deploys from CI.

## 3. Integration details & sync points

### A. Email (Resend)
1. Add above env vars on Render; restart backend; `GET /api/notifications/delivery-status` must return `email.configured = true`.
2. Send triggers from existing backend events:
   - Plan approval queue: customer receives "plan submitted for review" email; admin receives queue alert if admin email configured.
   - Plan approved: customer + matched venues/vendors receive enquiry email (vendor user email looked up from `vendors/{id}.userId` → `users/{uid}.email`).
   - Quotation submitted/accepted/declined → customer/vendor emails.
   - Payment captured/refunded → customer email with receipt details.
3. Store every attempt in `notification_deliveries` (channel, recipient, template, status, providerId/error) so admin can audit delivery.
4. Failure policy: email failure never blocks booking/payment; retry once on 5xx/timeout; log failures in delivery status.

### B. FCM push
1. Keep per-flavor `google-services.json`: `android/app/src/customer/google-services.json` and `android/app/src/partner/google-services.json` (partner app created in Firebase: package `com.eventology_app.partner`, app id `1:605358096794:android:992de5266d255429b17a23`).
2. Flutter: add `firebase_messaging`; after sign-in request permission, get token, `POST /api/notifications/device-token {token, platform}`; refresh token listener; remove token on sign-out.
3. Android 13+: `POST_NOTIFICATIONS` permission. Background data messages include `type`, `targetId` so tapping opens the right screen (approval, enquiry, booking, chat).
4. Backend already sends via `NotificationDeliveryService.sendPushToTokens`; wire it to the same event helpers as email. Remove stale tokens when FCM reports `messaging/registration-token-not-registered`.

### C. WhatsApp Cloud API
1. Existing webhook verifies HMAC with `WHATSAPP_APP_SECRET`; fills `WHATSAPP_VERIFY_TOKEN` before subscribing.
2. Keep current inbound agent flow: WhatsApp → identity map → LangGraph planner → reply. Outbound proactive messages (enquiry, approval, booking, payment) require approved templates when outside the 24-hour window.
3. Sync identity: user links WhatsApp from the app (`/api/whatsapp/initiate-link` → `LNK-WH-...` link). Store mapping in `whatsapp_identities`; never trust raw phone number as auth.
4. Add admin view of last delivery/error for WhatsApp.

### D. Instagram Messaging
1. Configure Meta webhook `GET/POST /api/instagram/webhook` with `INSTAGRAM_VERIFY_TOKEN`; verify signature with `INSTAGRAM_APP_SECRET`.
2. Check setup with `GET /api/instagram/status` (authenticated; returns booleans only). It reports token/app secret/verify token/business account readiness and the messages endpoint target.
3. Existing bridge runs DMs through the shared `ChannelConversationService` planner (same logic as WhatsApp); verify it only works for linked users for account actions; unlinked users get a linking prompt (`LNK-IG-...`).
4. Webhook handles text, quick-reply payloads and postbacks; attachments receive a short text-only reply. Replies use quick replies and fall back to plain text when Meta rejects quick replies.
5. App > Messaging channels shows Instagram configured/linked state and supports unlinking.
6. Add tokens/permissions renewal checklist (Meta long-lived tokens; page token refresh).
7. Keep rate limits/dedupe in Firestore (`channel_guard_service`).

### E. Razorpay payments + RazorpayX payouts (sync flow)
1. Set keys and webhook secrets on Render; `RAZORPAY_API_BASE_URL` defaults to live API. `isUsingTestDouble()` must be false once live keys exist; sandbox endpoints stay disabled in production.
2. **Client checkout (missing):** add `razorpay_flutter` for Android (or Razorpay Checkout JS/WebView for web). Flow:
   - Booking screen calls `POST /api/payments/create-order` (existing) → gets `orderId`, `amount`, `currency`, `keyId`.
   - Open Razorpay checkout with those values; on success get `razorpay_payment_id`, `razorpay_order_id`, `razorpay_signature`.
   - Call `POST /api/payments/verify` (existing); only backend marks `paymentStatus = paid` after HMAC verification. Never set paid locally.
3. Webhook `/api/payments/webhook` handles `payment.captured`, `payment.failed`, `refund.processed` idempotently and updates `payments`, `bookings`, `payments` ledger, notifications. Verify webhook secret before accepting.
4. RazorpayX payouts: settlement request calls `PaymentProviderService.createPayout` after verifier/escrow approval; webhook `/api/settlements/webhook/razorpayx` reconciles payout status/UTR; fail closed with `payout_not_configured` without keys/account.
5. Refunds: cancellation service calls Razorpay refund adapter when live; webhook updates refund state; no simulated refund in production.
6. Sync notifications: payment captured → email + push + in-app; refund → email + push; payout processed → vendor email/in-app.
7. Reconciliation: daily/manual admin action compares Razorpay orders/payments to `payments` collection; audit log every state change.

### F. Unified event → notification sync map
| Event | In-app | Email | Push | WhatsApp | Instagram |
|---|---|---|---|---|---|
| Plan submitted for admin review | Admin/customer | Customer + admin | Admin/customer | optional | optional |
| Plan approved / rejected | Customer + partners | Customer + partners | Customer + partners | template | template |
| Enquiry created | Partner | Partner | Partner | template | — |
| Quotation submitted | Customer | Customer | Customer | template | — |
| Quotation accepted / booking created | Customer + partner | Both | Both | Both | — |
| Payment captured / failed / refund | Customer + admin | Customer | Customer | template | — |
| Payout processed / failed | Partner + admin | Partner | Partner | template | — |

Implement these through one backend `notifyEvent(eventType, payload)` helper so channels stay in sync and delivery outcomes are logged in one place.

## 4. Build order once credentials arrive
1. Add backend env vars on Render; verify `/api/notifications/delivery-status`.
2. Implement unified `notifyEvent` + delivery log; wire existing plan/enquiry/quotation/payment/settlement services.
3. Add Flutter FCM plugin + token registration, Android notification permission, notification tap routing; rebuild both flavors.
4. Connect WhatsApp/Instagram webhooks in Meta; test verification handshake and one inbound DM; add template messages.
5. Add Flutter live Razorpay checkout; test with Razorpay test keys; then swap to live keys + webhook.
6. Run end-to-end smoke across customer/vendor/admin accounts and confirm admin analytics + delivery logs.

## 5. Security / compliance notes
- Never store raw card data; Razorpay checkout handles it. Keep keys only in Render/Vercel env, never in APK or repo.
- Verify every webhook signature (`x-razorpay-signature`, Meta `x-hub-signature-256`) and make handlers idempotent by event id.
- Keep guest/anonymous sign-in disabled (already enforced in app, API and Firestore rules).
- Money-moving actions (payout, refund, settlement) stay admin/verifier approved; no automation without explicit human approval.
- Keep consent-gated first-party analytics separate from payment data; no analytics PII.
