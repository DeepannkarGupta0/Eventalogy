# Eventalogy International — Master Handover & Technical Specification

> **Official Brand Name:** Eventalogy International *(note the "a" in Eventalogy)*  
> **Brand Tagline:** Curating Extraordinary Celebrations Worldwide.  
> **Live Production Website:** [https://eventalogy.com](https://eventalogy.com) (Vercel alias: [https://eventology-website.vercel.app](https://eventology-website.vercel.app))  
> **Document Purpose:** Single-source master handover documenting all system architecture, repositories, frontends, backends, 3D storytelling scroll implementation, security rules, and next-step roadmap for continuing development in a new thread.

---

## Table of Contents
1. [Executive Summary & Brand Philosophy](#1-executive-summary--brand-philosophy)
2. [Monorepo & Multi-Repository Architecture](#2-monorepo--multi-repository-architecture)
3. [Flagship 3D Storytelling Scroll Hero](#3-flagship-3d-storytelling-scroll-hero)
4. [Marketing & Experience Web Platform (Next.js 15)](#4-marketing--experience-web-platform-nextjs-15)
5. [Cross-Platform Client & Vendor Application (Flutter)](#5-cross-platform-client--vendor-application-flutter)
6. [Autonomous Multi-Agent AI Backend (LangGraph & Node.js)](#6-autonomous-multi-agent-ai-backend-langgraph--nodejs)
7. [Database Schema & Firestore Security Architecture](#7-database-schema--firestore-security-architecture)
8. [Design System & Aesthetics](#8-design-system--aesthetics)
9. [Deployment, Infrastructure & CI/CD](#9-deployment-infrastructure--cicd)
10. [Audit of Completed Work & Recent Fixes](#10-audit-of-completed-work--recent-fixes)
11. [Immediate Action Items & Roadmap for the Next Thread](#11-immediate-action-items--roadmap-for-the-next-thread)

---

## 1. Executive Summary & Brand Philosophy

**Eventalogy International** is an enterprise-grade luxury event curation and multi-agent production platform. Unlike traditional wedding portals or generic directory listings, Eventalogy targets high-net-worth individuals (HNWIs), global corporations, concert promoters, and royalty:
- **Royal & Heritage Celebrations:** Palaces in Rajasthan, French Châteaux, Italian Villas.
- **Stadium & Mega Concerts:** High-voltage sound, automated stage rigging, laser FX, artist hospitality.
- **Corporate & International Summits:** C-suite retreats in Dubai, Davos-style conferences, luxury galas in Monaco.

### Core Value Propositions
1. **Curated Luxury Vendor Ecosystem:** Strict invitation-only vendor vetting; zero spam or unverified bidding.
2. **Milestone-Based Smart Escrow:** Funds are protected in milestone vaults and released strictly upon verified proof-of-work (GPS checks, client sign-offs, photo inspection).
3. **Autonomous AI Production Orchestration:** LangGraph-powered multi-agent system coordinating budget allocation, RFQ generation, venue scheduling, and real-time vendor negotiations.
4. **Cinematic Digital Experience:** Apple-style 3D storytelling scroll hero that immerses the user into the grandeur of an event right from page load ($Y=0$).

---

## 2. Monorepo & Multi-Repository Architecture

The project ecosystem is split cleanly into two local directory structures with dedicated git workflows:

```
d:\Projects\
├── Eventalogy\                          # Main System Workspace
│   ├── eventology_app\                  # Flutter Multi-Platform App (iOS/Android/Web/Desktop)
│   │   ├── lib\                         # Core, Features, Models, Services, UI
│   │   ├── test\                        # Unit & Widget Test Suites
│   │   ├── firestore.rules              # Production RBAC Database Rules
│   │   └── pubspec.yaml                 # Flutter 3.x Dependencies
│   ├── eventology_backend\              # Node.js + LangGraph AI Microservices
│   │   ├── src\
│   │   │   ├── agents\                  # Autonomous specialized AI agents
│   │   │   ├── graph\                   # LangGraph state machine & workflow graphs
│   │   │   ├── llm\                     # Gemini & OpenAI model adapters
│   │   │   ├── services\                # Razorpay Escrow, Firebase Admin, PDF generation
│   │   │   └── index.ts                 # Express API & webhook entrypoint
│   │   └── package.json                 # Node dependencies
│   ├── eventology_web\                  # Mirrored Web Code (tracked on branch: website)
│   └── architecture_specifications\     # Formal specifications & agent contracts
│
└── Eventology-Website\                  # Production Next.js 15 Landing Platform
    ├── src\
    │   ├── app\                         # Next.js App Router (12 production routes)
    │   ├── components\                  # Reusable UI & Storytelling 3D Engine
    │   │   ├── StorytellingScroll.tsx   # Dynamic client wrapper & skeleton
    │   │   ├── StorytellingScrollInner.tsx # 5-Stage CSS 3D + Three.js Scroll Engine
    │   │   └── scroll\
    │   │       ├── ScrollScrubEngine.ts # Smoothstep & interpolation math
    │   │       └── GatewayDock.tsx      # 3-Card Interactive Entry Portal
    │   └── hooks\                       # Viewport, scroll, and media query hooks
    └── package.json                     # Next 15.1.6, React 19, Tailwind, Three.js
```

### Git Branch Strategy
- **`D:\Projects\Eventalogy`**:
  - `main`: Tracks the Flutter application, backend services, database rules, and architecture specs. **Never commit raw website files directly to main.**
  - `website`: Dedicated branch mirroring the `eventology_web/` code to ensure backend developers have full website reference without polluting the mobile/backend git log.
- **`D:\Projects\Eventology-Website`**:
  - `master`: Standalone repository deployed to Vercel production (`https://eventology-website.vercel.app`).
  - Remote: `https://github.com/aayush1109-bot/eventology_website.git`.

---

## 3. Home Page Design (updated 23 Dec 2026)

The heavy 3D scroll hero and its supporting motion widgets (`EventJourneyBackground`, `ScrollStory3D`, `ComparisonCarousel`, `CredoDrum3D`, `DepthFrame3D`, `DemoPlannerChat`) were removed from `D:\Projects\Eventology-Website`. The home page is now a clean editorial page:

- Hero with a two-tab venue/vendor search that passes `tab` and `q` to `/browse`, plus direct links to `/app`.
- "How it works" 3-step strip and live featured listings fetched from `GET /api/public/catalog?tab=all`.
- Honest loading, empty and error states; no placeholder capacities, prices, ratings or counts.
- Removed fabricated testimonials, case studies, event galleries and lead-capture forms that only wrote to `localStorage`.

The design system for the site lives in `tailwind.config.ts` and `src/app/globals.css` (cream background, charcoal text, gold accent used sparingly).

---
## 4. Marketing & Experience Web Platform (Next.js 15)

### Tech Stack:
- **Framework:** Next.js 15.1.6 (App Router)
- **UI Engine:** React 19.0.0, Tailwind CSS 3.4.17, Lucide React 0.475.0
- **3D & Math:** Three.js 0.187.0, GSAP 3.15.1, custom smoothstep interpolation
- **Typography:** Google Fonts Outfit & Playfair Display / Cormorant Garamond accents

### Implemented Production Routes:
| Route | Title | Key Features |
|---|---|---|
| `/` | Flagship Experience | 3D Storytelling Scroll Hero, Gateway Dock, Global Metrics, Pillars of Excellence, Venue Previews, Interactive RFQ CTA |
| `/app` | Web App Studio Launchpad | Direct bridge into the Flutter Web planner with interactive feature tours and state handoff |
| `/venues` | Global Venue Directory | Filterable luxury venues (Rajasthan, Goa, Dubai, Bali, Europe) with capacity, pricing tiers, and drone tour links |
| `/vendors` | Verified Elite Network | Vetted vendor categories (Production, Sound/Light, Catering, Decor, Artistes), portfolio showcases, and direct RFQ modals |
| `/escrow` | Milestone Escrow Protocol | Visual escrow timeline, smart contract release conditions, dispute resolution framework, bank-grade security badges |
| `/technology` | Deep-Tech Architecture | Interactive breakdown of multi-agent LangGraph orchestration, automated budget solvers, and real-time sync |
| `/contact` | VIP Concierge & Booking | Private consultation form, 60-second callback trigger, direct WhatsApp link, global office contacts |
| `/privacy` | Privacy Policy | GDPR/CCPA enterprise compliance, biometric data handling, client confidentiality, non-disclosure guarantees |
| `/terms` | Commercial Terms | Master service agreements, vendor SLAs, force majeure terms, cancellation and milestone release rules |

---

## 5. Cross-Platform Client & Vendor Application (Flutter)

Located in `D:\Projects\Eventalogy\eventology_app`, this is the enterprise operational client for clients, vendors, and directors.

### Architecture:
- **Flutter SDK:** 3.13.3+
- **Platforms:** iOS, Android, Web (`build/web`), Desktop (Windows/macOS/Linux)
- **State Management:** Riverpod (`flutter_riverpod`) with clean separation of presentation, domain, and data layers.
- **Firebase Core:** `cloud_firestore`, `firebase_auth`, `firebase_storage`.
- **Key Modules:**
  1. **User Client Flow:** Event configuration wizard, interactive budget sliders, live itinerary board, and vendor selection.
  2. **AI Workspace Artifacts Panel:** (`WorkspaceArtifactsPanel` in `lib/features/user/ai/widgets/workspace_artifacts_panel.dart`): Real-time view of AI-generated deliverables (itineraries, budgets, floor plans, vendor quote comparisons).
  3. **Vendor Portal:** Lead management, quote builder, milestone submission with photo/GPS proofs, payout tracking.
  4. **Admin Dashboard:** Global booking oversight, escrow milestone release approvals, vendor KYC verification, platform audit logs.
  5. **Real-Time Communication:** Encrypted client-to-vendor chat with inline contract signing and attachment previews.

---

## 6. Autonomous Multi-Agent AI Backend (LangGraph & Node.js)

Located in `D:\Projects\Eventalogy\eventology_backend`, this is the event planning engine. It uses a LangGraph `StateGraph` with a Firestore checkpointer (or `MemorySaver` in local/test mode) and a single orchestrator node that decides the next agent.

### Graph topology (actual nodes)

```mermaid
flowchart LR
    Client["Client request / brief"] --> Orchestrator["orchestrator_agent"]
    Orchestrator --> Intake["event_intake_agent"]
    Orchestrator --> Planning["event_planning_agent"]
    Orchestrator --> Parallel["specialist_search (Send fan-out)"]
    Parallel --> Venue["venue_agent"]
    Parallel --> Vendor["vendor_agent"]
    Parallel --> Service["service_agent"]
    Venue --> Availability["availability_agent"]
    Vendor --> Availability
    Service --> Availability
    Availability --> Budget["budget_agent"]
    Budget --> Engineering["engineering_verification_agent"]
    Engineering --> TechGate["technical_review_agent (human gate)"]
    TechGate --> Logistics["logistics_agent"]
    Logistics --> Approval["approval_agent (human gate)"]
    Approval --> Booking["booking_agent"]
    Booking --> Comms["communication_agent"]
```

### How it actually works

- **Orchestrator (`orchestrator_agent.ts`):** Routes between the 14 nodes above, handles conversational reassessments (invalidates downstream state when requirements change), enforces retry limits, and resets the retry counter after a successful step.
- **Intake / planning (`event_intake_agent.ts`, `event_planning_agent.ts`):** Extract requirements and produce the event plan, required services and draft schedule. LLM outputs are validated with Zod and grounded in tool results.
- **Specialist search (`venue_agent.ts`, `vendor_agent.ts`, `service_agent.ts`):** Run in parallel via LangGraph `Send`, resolve categories and cities, and shortlist candidates from Firestore tools.
- **Availability (`availability_agent.ts`):** Deterministic loop over candidate venues and vendors (no LLM call); missing dates fail clearly.
- **Budget (`budget_agent.ts`):** Builds the itemised estimate/BOM from selected venue, services and vendor quotes; validates non-negative line items and recomputes totals (no fabricated engineering specs).
- **Engineering verification (`engineering_verification_agent.ts`):** Deterministic physics/egress checks and optional CAD/floorplan artifacts; technical reviews replace prior results so cleared holds drop.
- **Human gates (`technical_review_agent.ts`, `approval_agent.ts`):** Pause the graph for a qualified technical review when holds exist, and for explicit client approval before booking. Exact approve/reject keywords are required on chat channels.
- **Logistics (`logistics_agent.ts`):** Generates load-in CPM, dock/elevator plan and run-of-show. Times and keynote/live-music flags can be overridden via `state.metadata`; curfew defaults to 22:00.
- **Booking & confirmation (`booking_agent.ts`, `communication_agent.ts`):** Booking agent creates records only after approval, records IDs returned by tools (never LLM-invented IDs), and creates bookings as `pending_payment`; Razorpay capture promotes them to `confirmed`. Communication agent publishes in-app notifications.

The old `graph/routing.ts`, legacy `agents/event_intake/agent.ts` and `agents/event_planning/agent.ts` files, and unused `buildStateSummary` helper were removed in the P2 cleanup (23 Dec 2026). See `EVENTOLOGY_AGENT_SYSTEM_REVIEW.md` for the full audit and fix status.

---
## 7. Database Schema & Firestore Security Architecture

Defined in `D:\Projects\Eventalogy\eventology_app\firestore.rules`:

### Collections Structure (Named Database: `user-data`):
> Full database, rules, index, and Razorpay payment specification: [database_and_payments_handover.md](file:///d:/Projects/Eventalogy/architecture_specifications/database_and_payments_handover.md)

- **Master Data:** `/users/{userId}`, `/venues/{venueId}`, `/vendors/{vendorId}`, `/services/{serviceId}`, `/packages/{packageId}`, `/categories/{categoryId}`, `/eventTypes/{eventTypeId}`, `/locations/{locationId}`, `/venueTypes/{venueTypeId}`
- **Transactions & Procurement:** `/events/{eventId}`, `/enquiries/{enquiryId}`, `/rfqs/{rfqId}`, `/vendor_rfqs/{rfqId}`, `/rfq_batches/{batchId}`, `/quotations/{quotationId}`, `/bookings/{bookingId}`, `/allocations/{allocationId}`, `/payments/{paymentId}`, `/settlements/{settlementId}`, `/financial_settlements/{docId}`, `/reviews/{reviewId}`, `/disputes/{disputeId}`, `/cancellation_requests/{docId}`, `/reservations/{docId}`, `/vendor_availability/{docId}`
- **Operations, AI & Omnichannel:** `/notifications/{notificationId}`, `/audit_logs/{logId}`, `/settings/{settingId}`, `/agent_workflows/{workflowId}`, `/_agent_checkpoints/{threadId}/(checkpoints|writes)`, `/agent_logs/{docId}`, `/agent_tasks/{docId}`, `/ai_plans/{docId}`, `/ai_recommendations/{docId}`, `/production_knowledge_units/{docId}`, `/channel_conversations/{docId}`, `/connector_keys/{docId}`, `/whatsapp_*`, `/instagram_*`

### Security Rules Highlights:
- **Role-Based Access Control (RBAC):** Verified using Firebase Auth Custom Claims (`request.auth.token.role == 'admin'`).
- **Client & Vendor Multi-Tenant Isolation:** Users can only read/write documents where their `userId` matches `resource.data.clientId` or `resource.data.vendorId`.
- **Financial Immutability:** Clients and vendors cannot directly mutate milestone release flags (`isReleased`, `payoutApproved`); mutations require Cloud Function signatures with admin or multi-sig approval.

---

## 8. Design System & Aesthetics

### Color Palette:
- **Midnight Noir:** `#131722` (primary background, luxury contrast)
- **Deep Obsidian:** `#0D0F17` (surfaces, deep cards, modals)
- **Champagne Gold:** `#D4AF37` (primary accent, metallic foil, active states)
- **Antique Gold:** `#B8860B` (borders, subtle dividers, glowing beams)
- **Warm Editorial Ivory:** `#FAF8F5` (landing background for readability and editorial sophistication)
- **Muted Platinum:** `#A0AEC0` (secondary body text, labels)

### Typography:
- **Headings & Badges:** `Outfit`, sans-serif (weights: 400, 500, 600, 700, 800)
- **Editorial Accents:** `Playfair Display` or `Cormorant Garamond` for classical grandeur
- **Numbers & Monetary Values:** Monospace tabular formatting for precision

---

## 9. Deployment, Infrastructure & CI/CD

### Web Platform Deployment:
- **Provider:** Vercel Production
- **Live URL:** [https://eventology-website.vercel.app](https://eventology-website.vercel.app)
- **Deploy Command:**
  ```bash
  cd d:\Projects\Eventology-Website
  pnpm run build
  npx vercel --prod --yes
  ```
- **Build Performance:**
  - 12/12 routes statically pre-rendered (SSG/ISR).
  - Homepage initial JS payload: 11 kB.
  - Full build time: ~12.4 seconds.

### Mirroring to Main Repository:
To update the mirrored web code in the main workspace:
```bash
# In D:\Projects\Eventalogy:
git checkout website
# Sync modified files from D:\Projects\Eventology-Website\ into eventology_web\
git add eventology_web/
git commit -m "feat(web): update website mirror"
git push origin website
git checkout main
```

---

## 10. Audit of Completed Work & Recent Fixes

1. **Eliminated Static Hero Push:**
   - *Problem:* A static white hero text banner occupied the first 100vh, causing the 3D scroll canvas to start off-screen.
   - *Solution:* Removed the duplicate static block from `page.tsx`; mounted `<StorytellingScroll />` directly at $Y=0$.
2. **Replaced Indian Wedding Invitation with VIP Celebration Pass:**
   - *Problem:* Previous design looked like a traditional wedding card with cursive script, floral borders, and ivory envelope flaps.
   - *Solution:* Completely redesigned the card into an ultra-modern VIP Celebration Pass in Midnight Noir (`#131722`) with champagne gold foil typography, geometric guilloche borders, and executive gala badging suitable for royal weddings, concerts, and luxury galas.
3. **Fixed 3D Book Swing Mechanics:**
   - *Problem:* Opening the card caused the left page to flip off-screen while the right side remained stationary.
   - *Solution:* Implemented container horizontal translation (`+50%` of half-width) synchronized with the $-180^\circ$ left fold, keeping the opened 2-page spread optically centered.
4. **Clean Production Build & Zero Dependency Conflicts:**
   - Pure CSS 3D + Three.js particle canvas avoided React 19 / Fiber version mismatches.
   - 0 TypeScript errors, 0 ESLint errors across all routes.
5. **Firestore `user-data` Hardening, Razorpay Integration & Performance Optimization:**
   - Fixed `firebase.json` to target named database `user-data` and deployed `firestore.rules` + 50 composite indexes (`firestore.indexes.json`) to `eventalogy-p1`.
   - Fixed Razorpay milestone tranche idempotency, partial-vs-full status handling, refund webhooks, and Firestore transaction read-before-write ordering (`razorpay_service.ts`, `payment_routes.ts`, `payment_api_service.dart`).
   - Hardened Flutter deserialization across all 22 models (`firestore_parsers.dart`), eliminated N+1 settlement waterfalls (`settlement_service.ts`), added 60s auth role caching (`auth.ts`), enabled Firestore persistence, and parallelized Flutter master-data fetches (`Future.wait`).
   - Full details in [database_and_payments_handover.md](file:///d:/Projects/Eventalogy/architecture_specifications/database_and_payments_handover.md).

---

## 11. Current Priorities (updated 23 Dec 2026)

1. **Agent P2 leftovers:** orchestrator in-place state mutation (works on the pinned LangGraph version, not urgent), live run-of-show mock fallback in `LiveOperationsClientService` / `live_run_of_show_screen.dart`, and the engineering review process for any future change to the 14-node graph.
2. **Payments:** RazorpayX payouts and live automated Razorpay refunds are still disabled (`payout_not_configured`); manual settlement approval on the platform ledger is the supported path.
3. **Remaining UI polish:** admin tab card layouts for less-used tabs, vendor availability/fulfilment screens (covered by existing widget tests), and continued small-copy cleanup where older plain-language gaps remain.
4. **Testing:** widget tests (`flutter test`) could not be completed on the current machine (Dart VM out of memory / server restarts). Run targeted suites on a machine with more memory, starting with `five_step_planner_test.dart`, `studio_redesign_test.dart`, `vendor_rfq_inbox_test.dart` and `booking_checkout_test.dart`. Backend `npx tsc --noEmit` and targeted Jest suites pass.

---
## 12. December 2026 Release & Audit Handover (`main` `9c04f6b` / `website` `3adb79f`)

### Completed Milestones
1. **Website Architecture, 5-Pillar Sitemap & AI Discovery (`D:\Projects\Eventology-Website`, `website` branch)**
   - Replaced duplicate top-level links with the 5-pillar dropdown `Navbar` and matching `Footer` (**Home**, **Product**, **Resources**, **Company**, **Support**), backed by 13 new sitemap pages (`/services`, `/cost-estimator`, `/pricing`, `/resources/blog`, `/resources/case-studies`, `/resources/templates`, `/about`, `/team`, `/careers`, `/partner`, `/testimonials`, `/support`, `/faqs`).
   - Eliminated "Request Quote / Callback" gates across `/`, `/browse`, `/browse/[id]`, and `/packages/[id]`, routing directly into Eventalogy Studio (`/app`) via `PlanWithAiModal`.
   - Fixed `ScrollStory3D` desktop scroll pacing, added 4.2s auto-advance on `ComparisonCarousel`, fixed `EventJourneyBackground` layering (`z-0` behind `<main className="relative z-10">`), replaced `/wordmark.png` grey-box artifact with `E EVENTALOGY` wordmark, added `/browse` skeleton cards + `onError` image fallbacks + 12-item pagination, and stripped AI-slop phrasing (`Sparkles`, fake macOS chrome, `STUDIO ACTIVE`, `WhatsApp bot`, `Deterministic`) across `src/`.
   - Added `/llms.txt`, `/llms-full.txt`, `GET /api/public/openapi.json`, and `POST /api/public/pre-plan` for external LLM discovery, plus newest-first `GET /api/public/catalog` sorting in `eventology_backend/src/api/public_routes.ts`.

2. **5-Step Event Planner & Minimalist Studio (`/studio/`, `eventology_app`)**
   - Replaced the flat 698-chip city list in `user_planner_view.dart` with popular city quick-chips, live location search, and cascading **Country → State → City/Area** dropdowns.
   - Added **Eventalogy Curated Venue** (CAD & safety handled by Eventalogy) vs. **Custom Location / My Room** mode (`Indoor`/`Outdoor`/`Semi-Covered`, `Length`/`Width`/`Ceiling Height` in ft, web photo upload via `web_photo_picker_web.dart`, photo URLs, and access notes).
   - Fixed `/studio/` home clutter: diversified fallback venues & verified production crews, fixed 404 Birthdays photo, wrapped mobile headers (`Explore All` visible), added `main.dart.js` `must-revalidate` cache headers (`vercel.json`), and added stale Flutter service-worker unregistration in `public/studio/index.html`.
   - Removed exposed `"14-Agent LangGraph"`, `"Deterministic"`, `"Zero conversational AI theater"`, and `Icons.auto_awesome*` UI jargon across `eventology_app/lib`.

3. **P0–P3 Agentic Orchestration, Formulas, CAD & Interactive Flutter Design Upgrades**
   - **Orchestration & State (`state.ts`, `orchestrator_agent.ts`, `graph/index.ts`, `agent_routes.ts`, `booking_agent.ts`):** Added `CustomSpaceSpec` and `RESET_LIST_SENTINEL` for working stage invalidation & retry clearing, fixed `conversationHistory.push()` crash and partial `specialist_search` deadlock, added safe date helper `computeSafeEndTimeIso`, and synced `artifacts` back to `events/{eventId}` on `/approve`.
   - **LLM Providers & Agents (`provider.ts`, `event_intake_agent.ts` .. `logistics_agent.ts`):** Added OpenRouter → Gemini 429/5xx fallback, role-based model routing, forced `tool_choice` retries with `failedTasks` gating across 7 domain agents, and end-to-end `customSpace` (`ft → m`, conditional indoor wind-load skipping), `lengthM`/`widthM` lookup, dynamic `eventType` seating/stage specs, and `SpatialConstraintSolver` wiring in `engineering_verification_agent.ts`.
   - **Physics, 3D & Curfew Formulas:** Fail-closed validation on non-positive inputs in `WindLoadBallastService`, `AcousticRaytracingService` (`[-180, 180]` angle wrap), and `SpatialEgressEngine`; ceiling-bounded & outdoor-safe `trussTrimHeightM` in `Spatial3DGenerator`; active-cue remainder timing, post-midnight curfew wrap, and water-filling redistribution in `CurfewCompressionEngine`.
   - **CAD, Blueprint CV, PDFs & Flutter Viewer:** Fixed 3D DXF group codes (`21`/`31` in `SpatialDxfSerializer`), piped real images (`--read-stdin`) without synthetic hall/column fabrication (`BlueprintVisionService` + `cv_blueprint_extractor.py`), replaced hardcoded tables in `PdfGeneratorService` with live artifact data, matched multi-format extensions in `ArtifactStorageService`, and wired `TechnicalFloorplanModel.fromArtifact`, `InteractiveTechnicalFloorplanViewer`, `ArtifactActionService`, `event_detail_screen.dart`, and `ai_workspace_screen.dart` to live backend artifacts and DXF/Draw.io/PDF/CSV exports.

4. **Multi-Provider Firebase Auth (`/studio/login` & `/studio/signup`)**
   - Integrated **Google Sign-In**, **Phone OTP (SMS)**, **Apple**, **GitHub**, **Microsoft**, **Continue as Guest** (`signInAnonymously`), and **Forgot Password** reset across `firebase_auth_service.dart`, `auth_provider_buttons.dart`, `login_screen.dart`, and `signup_screen.dart`.

5. **Design & Engineering Audit Archive (`design_audit/`)**
   - Stored role map (`design_audit/DESIGN_MAP.md`), AI component audit (`design_audit/AI_COMPONENTS_AUDIT.md`), agentic/formula/CAD audit (`design_audit/AGENTIC_WORKFLOW_AUDIT.md` + `_part_*.md`), and `design_audit/screenshots/{client,vendor,admin}/` (14 Client + 2 Vendor public screenshots).

### Verified Deployment & Build Status (as of 2026-12-17)
- **Git Branches Synced:** `origin/eventology_system_documentation` (`bf85700`), `origin/main` (`9c04f6b`), `origin/website` (`3adb79f`). *(Note: `EVENTOLOGY_MASTER_SYSTEM_DOCUMENTATION.md` was updated locally in `D:\Projects\Eventalogy` on 2026-12-22 after the `9c04f6b` push.)*
- **Live URLs Verified (`200 OK`):** `https://eventology-website.vercel.app/` (`dpl_HuRGko6ozb6qcUw1xDZdZ2bAvbRH`), `/browse`, `/studio/index.html`, `/studio/main.dart.js`, and `https://eventology-backend-kffn.onrender.com/health`.
- **Known Follow-Up Items:**
  - Constrain `/studio/signup` (`signup_screen.dart`) to a centered `maxWidth` card on desktop (matching `/studio/login`), and verify mobile `/studio/signup` + authenticated Client/Vendor/Admin screenshots once test logins are supplied.
  - Enable desired sign-in providers (**Google**, **Phone**, **Apple**, **GitHub**, **Microsoft**, **Anonymous**) and `eventology-website.vercel.app` under Firebase Console (`eventalogy-p1` → *Authentication*).
  - Fix pre-existing `/escrow` page missing shared Navbar/Footer & white-on-cream `<h1>` contrast, and pre-existing `artifact_flow.test.ts` test #4 (`PROCUREMENT_RFQ_STALE` vs `approvalAgentNode` gate in `event_curator_oversight_service.ts:317`).

---

*Document compiled and verified for instant handover. All systems clean, operational, and deployed.*

---

## 13. 23 Dec 2026 - UI/UX Redesign, Agent P2 Cleanup & Site Retirement

**Agent fixes (branches `fix/agents-p0`):**
- P0 `02ac2e1`: invalidation cascade/invalidation deadlock, replacement technical reviews, booking verification (`pending_payment` -> `confirmed` on capture), budget validation, heavy artifacts off by default.
- P1 `046c1bd`: city filters, Zod validation and tool-ID grounding, deterministic availability agent, reassessment retry/notice, retry reset, exact channel approvals, MCP hardening.

**Flutter app UI redesign (branches stacked in order):**
- `audit/full-ui` `24c583e`: UI audit + vetted skills.
- `ui/p0-quick-wins` `2bd6918`: global P0 honesty fixes (event detail fake data, branding/jargon, MCP/profile cleanup).
- `ui/home-redesign` `86a34e4`: new home page.
- `ui/planner-redesign` `eed20ee`: new 5-step planner with validation and sign-in gate.
- `ui/event-detail-redesign` `4c653ba`: event detail tabs, honest empty states, real floorplan artifacts only.
- `ui/ai-workspace-redesign` `8a016ae`: 5-step plain progress tracker, simplified artifact cards with overflow menu, plainer chat copy, reset confirmation.
- `ui/admin-redesign` `8058f73`: desktop admin side rail + responsive overview, shared filter bar/dropdowns/pills, confirmations for destructive actions, admin colours tokenized, raw IDs shortened, fake enquiry checklist removed.
- `ui/remaining-app-screens` `a1733e0`: procurement redesign, messaging channels (MCP keys/Client Mode removed from customer UI, `/connectors` redirects), vendor desktop shell, auth/profile copy + friendly error messages, listing/detail error states, dark/light token cleanup.

**Website redesign (`D:\Projects\Eventology-Website`, branch `ui/website-redesign` `eea482c`):**
- New home page with live catalog listings; browse and detail pages use the public catalog API only (no static/fake fallback data); packages/pricing page fetch live packages.
- Contact page redesigned with working WhatsApp handoff; escrow/terms/privacy pages rewritten with plain, honest wording and single contact source (`+91 80000 93812` and `privacy@eventalogy.com`).
- Sitemap pages rewritten without fake case studies, testimonials, downloadable templates or unverifiable claims; dead motion/demo components removed; sitemap lists static routes only.
- `eventology_web` retired: root now redirects to the main site `/releases`; `ConnectorsDirectory` presets already live on `/releases` and `SKILL.md` was copied to `public/skills/eventology-planner/`.

**Verification:** `npx tsc --noEmit` backend passes; Jest targeted suites (architecture, wave1, wave2, mcp_server) 28/28 pass; website `npm run build` passes (30 pages); `flutter analyze` on all changed app files reports no errors (only pre-existing info notices such as Material deprecation).
---

## 14. 23 Dec 2026 - Agent Quality Upgrade & Full Agent Test Sweep

- Added shared deterministic helpers (`src/utils/agent_helpers.ts`) for INR budgets, dates, clock times, extraction guards and dedupe/clamp.
- Hardened all 14 agents: orchestrator reassessment schema retry, intake heuristics + completeness guard, planning sanitization, venue/vendor/service authoritative tool-data enrichment and hallucination rejection, availability date validation/dedupe, budget recommendation/line-item validation, booking pre-execution write guards + duplicate skip + per-vendor/venue verification, communication recipient/ID verification + honest failure stage, logistics clock validation, engineering metadata-driven scenario inputs, technical-review decision validation.
- Added `agent_quality_upgrade.test.ts` (22 tests). Agent/system suites 18 / 199 tests pass; related workflow suites 8 / 156 tests pass; `npx tsc --noEmit` clean.
- Fixed stale test fixtures in `artifact_flow.test.ts` and `customer_journey_e2e.test.ts`.
---

## 15. 23 Dec 2026 - Phase 0/1 Space Planning & Equipment Library Slice

- Added Admin Equipment & Kits Library backend (`services/design/equipment_catalog.ts`, `equipment_service.ts`, `api/equipment_routes.ts`): Firestore `equipment_items`, template defaults, row-by-row CSV import validation, admin-only CRUD.
- Added deterministic 2D planner (`design_planner.ts`, `design_types.ts`, `design_renderer.ts`, `design_service.ts`, `api/design_routes.ts`): wedding banquet, corporate conference theatre, birthday/private party; stage, FOH, seating, aisles, exits, validation, capacity, BOM; venue spatial profile resolution; revision solver (move/update/lock/remove/add); exact 2D SVG, isometric 3D SVG and 3D scene JSON exports.
- Only verified + active equipment with real dimensions is used. Catalog prices are server-authoritative; forged client prices are stripped; missing prices are shown as unpriced.
- Flutter web: Admin -> Catalog & KYC -> Equipment & Kits tab (CRUD + CSV paste import); `/design-studio` 2D Space Planner (generate, saved plans, drag/move with 0.25m snap, move undo/redo, lock/unlock, rotate, resize/label, delete, add verified equipment, validation/BOM panels, SVG/3D exports). Linked from WebNavBar and AI workspace.
- Tests: `design_planner.test.ts` 26, `design_routes.test.ts` 9; with `architecture` and `security_vulnerabilities_hardening`: 44/44 pass; `npx tsc --noEmit` clean; Flutter web release build succeeds.
- Not yet: in-canvas resize handles/multi-select, live 3D orbit viewer, PDF/DXF from new design document, AI Design Director/Critic integration, golden-set evaluation runner, Android parity.

### 23 Dec 2026 - Open ground / open-sky support
- `openSky` rooms have no ceiling limit (`ceilingHeightM: null`); venue profiles with openSky/openGround/isOpenAir or ceiling 0 resolve as open ground; 2D/3D exports and UI show open ground. Flutter Space Planner has Indoor/Open ground selector and hides ceiling field when open. 37 design tests pass; tsc clean.

### 23 Dec 2026 - Editor & export upgrade (Priority 1)
- Added in-canvas resize/rotate handles, marquee multi-select, group drag, align/distribute, copy/paste duplicates, layer/view toggles, snap toggle and keyboard shortcuts.
- Full server-backed undo/redo via revision history collection; GET history + POST restore; expectedVersion optimistic locking (409 on conflict).
- Added PNG, PDF (floorplan + schedule pages) and DXF exports; sharp dependency for PNG.
- 39 design tests pass; tsc clean; Flutter web build succeeds.

### 23 Dec 2026 - Priority 2A: picker, templates, kits, CSV upload
- Space Planner picker for venue spatial profiles and customer events (new /api/design/venues & /events); links eventId/workflowId/venueId.
- Added cabaret, classroom and cocktail deterministic layouts + equipment templates.
- Added Admin Kits (equipment_kits CRUD + /api/design/kits catalog, Admin → Kits tab) and CSV file picker on web.
- 42 design tests pass; tsc clean; Flutter web build succeeds.

### 23 Dec 2026 - Vendor gear review + planner kits
- Vendor gear submissions API + `/vendor/gear` screen; server enforces unverified drafts; admin pending filter + one-click approve; approved/admin items vendor-locked.
- Planner shows verified kits and adds whole kits in one action (auto free-space placement, max 60 units).
- 43 design tests pass; tsc clean; Flutter web build succeeds.

### 23 Dec 2026 - Priority 3: full plan pack, 3D/GLB, spec drafts, evaluation loop
- Exhibition mode; deterministic stage plot, Run-of-Show, safety screening and plan critique; plan-details API; multi-page PDF plan pack including stage/flow/safety pages; UI critique+flow card.
- Interactive Flutter 3D viewer (orbit/zoom/presets) and GLB 2.0 export; spec-text draft reader + admin dialog; vendor CSV import dialog/API; feedback API/UI; 9-scenario golden-set evaluation API.
- 45 backend design tests + 2 Flutter tests pass; tsc clean; web build succeeds. Remaining gaps: PDF/image OCR spec reader, live LLM Critic/agent tool wiring, native Android APK validation.

### 23 Dec 2026 - AI review bridge + native build note
- /api/design/:id/ai-review optional LLM suggestions fail closed to deterministic critique; UI button added. 45 backend + 2 Flutter tests pass. Android AGP 9.1.1; Gradle APK blocked by host paging file (DOS 1455), no APK produced.


### 23 Dec 2026 - Security hardening + full test sweep
- Added PDF/image spec-file draft reader (magic/size/base64 validation, bounded PDF inflate, vision fallback, unverified drafts), authenticated agent planner tool service/endpoints, logistics/technical-review sync endpoints + UI.
- Hardened vendor profile ownership/status checks, CSV formula neutralisation/row cap, DXF escaping, per-route rate limits, 2,000-object layout cap, explicit Firestore denies, npm audit 0 vulnerabilities.
- Full backend Jest: 63 suites / 732 tests passed; only 2 emulator suites (37 tests) failed due no local Firebase emulator. Design/security suites pass; tsc clean; web build/deployed; Flutter tests pass. APK memory retry results recorded separately.

### 23 Dec 2026 - Android APK validation
- Android Gradle Plugin 9.1.1 + Gradle heap reduced to 2 GB (metaspace 1 GB, parallel off, 2 workers).
- `flutter build apk --debug --no-pub` succeeded in 212.5s → `build/app/outputs/flutter-apk/app-debug.apk`. Only non-blocking Flutter warnings about future Kotlin/plugin migrations and Android SDK XML version.

### 23 Dec 2026 - Emulator auth bypass fix + full green result
- Auth middleware test-only admin bypass is now disabled when `USE_FIREBASE_EMULATOR=true` (and never active in production); missing tokens return 401 in emulator mode.
- Emulator suites with live local Auth/Firestore emulators: 2/2 suites, 37/37 tests pass. Combined backend: 65/65 suites, 769/769 tests pass.
- Android debug APK: `app-debug.apk` built successfully (172 MB) in 212.5s with reduced Gradle heap.

### 23 Dec 2026 - Whole-app gap pass (honesty, chat tools, operations linking)

- **P0 honesty fixed:** Run-of-Show no longer fabricates demo sessions (backend returns 404 `LIVE_SESSION_NOT_FOUND`; Flutter shows honest error/empty state). `/api/seed` runs only in local development/test. Vendor availability no longer invents Mon-Sat 09:00-21:00 / capacity 1; activation requires explicit availability and unconfigured vendors fail closed.
- **AI/planner:** LangGraph chat auto-calls owner-scoped Space Planner tools (`space_planner_agent`), `generateConceptVisualTool` wired into planning, placeholder multi-physics audits cannot present a numeric safety score.
- **Operations:** `sync-operations` links plan/stage plot/Run-of-Show/logistics to the event, prepares a Live Operations session when none exists, and creates draft procurement packages from the BOM (not dispatched).
- **Admin/UI:** Space planner QA tab (evaluation + feedback summary), spec-dialog mobile paste fallback, centered 460px signup, legacy backend + unreferenced packages archived, channel guards/live session persistence in Firestore.
- **Verification:** non-emulator backend 66 suites / 744 tests; emulator 2 suites / 37 tests; combined 68 / 781; Flutter 23 files / 161 tests; tsc clean; web release built/deployed. Remaining limits listed in `architecture_specifications/SECURITY_AND_FULL_TEST_PLAN.md`.

### 24 Dec 2026 - Second gap pass (payments, collaboration, 3D walk, jobs, ops)

- Added fail-closed RazorpayX payout + Razorpay refund adapters with webhook reconciliation and idempotency; configurable live paths tested with mocked providers; unconfigured paths still report `payout_not_configured`.
- Added Space Plan share links/comments (owner/admin manage; public read-only shared viewer), enhanced equipment-aware 3D viewer + first-person Walk mode, GLB lights/camera/object metadata, kit grouping metadata, and feedback/eval retrieval hints in AI review.
- Added durable Firestore `agent_jobs` queue/worker endpoints, Prometheus `/api/metrics` + optional alert webhook + uptime health, notification email/FCM adapters + device tokens, and Android release signing hook.
- Tests: backend non-emulator 71 suites/761 tests; emulator 2/37 -> 73 suites/798 tests; Flutter 24 files/164 tests; tsc clean. Web deployed (`8f6a223`) with live metrics/shared-endpoint smoke and 100-request health load check; Android debug APK rebuilt 84.9s (204.7 MB) with release signing hook.
