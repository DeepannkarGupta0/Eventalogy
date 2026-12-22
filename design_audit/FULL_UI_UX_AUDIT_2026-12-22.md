# Eventology Full UI/UX Audit — App, Marketing Website & Web App

**Date:** 22 December 2026  
**Scope:**
- Flutter app — `eventology_app/lib` (53 screen/view/tab files; routes from `app_router.dart`)
- Marketing website — `D:\Projects\Eventology-Website` (26 `page.tsx` routes)
- `eventology_web` — small Next.js app in this repo (2 route/layout files)

**Method:** Read-only static code review, done in three parallel audits (Flutter app, website + web app, screen flows). No builds, no browser screenshots yet. Critical website/app findings were spot-checked against source. Visual verification (running app + screenshots) is the next step before implementation.  
**Related docs:** `EVENTOLOGY_AGENT_SYSTEM_REVIEW.md` (backend agents, 22 Dec 2026), `design_audit/AI_COMPONENTS_AUDIT.md`, `design_audit/DESIGN_MAP.md` (older; some items already fixed in code).  
**Design skills installed for the redesign work:** `frontend-design`, `web-design-guidelines`, `apple-design`, `ui-ux-pro-max`, `vercel-react-best-practices` (in `.agents/skills/`).

---

## 1. Executive summary

Both frontends look like fast, feature-rich prototypes rather than a finished product. The biggest problems are not missing features — they are **jargon exposed to customers, fake/hardcoded fallback data, inconsistent design systems, unreadable pages on the website, and broken data wiring in browse/search**.

| Product | Route/screen count | Average screen score | Headline |
| :--- | :---: | :---: | :--- |
| Flutter app | 40 routes / 53 screen files | ~4.8 / 10 | Huge feature surface, weak polish. Customer screens leak "14-agent / NBC / RFQ / PAYOUT" jargon; event detail shows hardcoded safety numbers and a demo BOM as if real; vendor portal is phone-only even on desktop. |
| Marketing website | 26 page routes | ~4.7 / 10 | Three pages have unreadable white-on-cream text; root layout has no Navbar/Footer; contact form is fake; API listings lead to 404 details; 14 pages are the same generic 3-card shell. |
| `eventology_web` | 1 real page | — | Duplicate of website `/releases` + `/technology` in a second design language. Recommend retiring / redirecting to main site (per user decision: inspect then retire/redirect). |

**Highest-priority quick wins (all low/medium effort):**
1. Fix the three unreadable website pages (`/escrow`, `/terms`, `/technology`) and move Navbar/Footer into the root layout.
2. Stop the Event Detail screen from showing hardcoded BOM / life-safety numbers and "APPROVED" status when no real artifact exists.
3. Strip internal AI/agent jargon and "14-Agent / LangGraph / DET / LIVE BACKEND" labels from all customer screens.
4. Fix website `/app` losing the planner context (query string ignored) and `X-Frame-Options: DENY` blocking the inline Studio iframe.
5. Make `/browse/[id]` work for API-sourced listings (currently static-only → 404s).
6. Replace fake contact form with a real endpoint/WhatsApp handoff, or clearly say it's not wired yet.
7. Remove developer/sandbox disclaimers and "Developer Tools" role switch from customer profile/checkout.

---

## 2. Flutter app audit

### 2.1 Screen map (grouped by area)

Scores are code-review scores (1–10). "Top issues" are short forms; detailed evidence follows in §2.2–2.4.

#### Auth & entry (score ~4–6)
| Route | File | Purpose | Top issues | Score |
| :--- | :--- | :--- | :--- | :---: |
| `/` (mobile) | `features/auth/splash_screen.dart` | Branded splash → role landing | Brand written "EVENTALOGY"; hard 2s timer; remote Unsplash background with no offline/error path | 6 |
| `/loading` | `app_router.dart` redirect | Blank spinner | No logo/context; flashes on every auth refresh | 6 |
| `/login` | `features/auth/login_screen.dart` | Email/Google/Phone/Apple/GitHub/MS/Guest sign-in | "EVENTALOGY" + "Access Portal" jargon; 7 auth choices crowd primary form; raw exception snackbars; no show-password | 4 |
| `/signup` | `features/auth/signup_screen.dart` | User vs Vendor signup | "Join Eventalogy" misspelling; submit is a `GestureDetector` not a button; 5 providers + long vendor form; no password rules; hardcoded fallback category list | 4 |

#### Customer / user app
| Route | File | Purpose | Top issues | Score |
| :--- | :--- | :--- | :--- | :---: |
| `/` (web), `/home` | `features/user/home/user_home_view.dart` | Home with brief bar + venue/crew strips | Static city/guest lists; fake placeholder venue when DB empty; duplicate "Create Event" vs "Planner" entry points; "5-Step Planner" CTA label | 6 |
| `/planner` | `features/user/planner/user_planner_view.dart` | 5-step planner | "14-agent workspace", "Activate 14 AI Agents & Build Plan", NBC/CAD jargon; step chips allow skipping validation; login wall after 5 steps | 5 |
| `/planner/details/:id` | `features/user/planner/event_planner_screen.dart` | Package list by event | Lists all packages ignoring `eventTypeId`; no CTA to enquiry | 5 |
| `/ai-chat` | `features/user/ai/screens/ai_workspace_screen.dart` | Split AI results + chat workspace | Developer/agent jargon; 9.5px badges; badge soup per artifact card; 5+ buttons per card; reset without confirm | 4 |
| AI widgets | `agent_chat_panel.dart`, `agent_pipeline_tracker.dart`, `floating_ai_concierge.dart` | Chat, pipeline, floating assistant | "14-AGENT ORCHESTRATION", "DET/GATE/LLM" pills, "Our 14-agent planner", "Agents Running…", "Live AI Event Concierge", hardcoded Raipur/Delhi starter prompts | 3 |
| `/my-events` | `features/user/events/screens/my_events_screen.dart` | Event list | No search/filter; city default "RAIPUR"; duplicate add button (FAB + AppBar) | 5 |
| `/my-events/:id` | `features/user/events/screens/event_detail_screen.dart` | 6-tab event workspace | Hardcoded safety/ROS/demo BOM data; "APPROVED" shown with no artifact; both header CTAs open the same sheet; mismatch between BOM tab and summary total | 3 |
| `/venues`, `/vendors`, `/vendors_tab` | `catalog/screens/venue_listing_screen.dart`, `vendor_listing_screen.dart` | Catalogs | No search/filter/sort UI; raw `Error: …` text; fixed grid extent; mobile/desktop density issues | 5 |
| `/venues/:id`, `/vendors/:id` | `catalog/screens/venue_detail_screen.dart`, `vendor_detail_screen.dart` | Detail + enquiry | Fixed-height hero; Unsplash fallback; raw image errors; "Verification & Escrow Ledger" jargon; no gallery/error handling | 4 |
| `/procurement/:workflowId` | `features/user/procurement/screens/event_procurement_screen.dart` | RFQ + escrow milestones | Status chip Row not scrollable (overflow); "PROCUREMENT PIPELINE/RFQ" jargon; no max-width container | 5 |
| `/operations/live-ros` | `features/user/operations/screens/live_run_of_show_screen.dart` | Live run-of-show deck | Mock session shown as LIVE; "SHA-256 / Curfew Sentinel" debug labels; dense mono UI; demo not labelled clearly | 3 |
| `/operations/session/:eventId/station/:stationId` | `features/user/operations/screens/crew_station_screen.dart` | Crew cue console | Hardcoded 7 stations; 10–11px mono text; no persistence of notes | 4 |
| `/my-enquiries` | `features/user/enquiries/screens/customer_enquiries_screen.dart` | Enquiry tracker | Inconsistent uppercase title style; check raw status keys shown | 6 |
| `/my-bookings` | `features/user/bookings/screens/customer_bookings_screen.dart` | Bookings list + pay/cancel | Inconsistent title styling; raw error text | 6 |
| `/booking-checkout/:id` | `features/user/bookings/screens/booking_checkout_screen.dart` | Quotation + Razorpay checkout | "Sandbox Simulation vs Real Money", "External Disbursement… unconfigured", "100% Full Obligation" developer/legal copy exposed; raw vendorId fallback | 4 |
| `/link-whatsapp`, `/connectors` | `features/user/whatsapp/whatsapp_link_screen.dart` | Channel linking + MCP keys | Customer screen exposes API keys and AI client names (Antigravity/OpenCode/Kimi/MiniMax); duplicate route; should be dev-only section | 4 |
| `/become-vendor` | `features/user/profile/become_vendor_screen.dart` | 5-step vendor onboarding/KYC | Very long single form; hardcoded 7 cities/categories on fetch failure; duplicate with vendor signup | 5 |
| `/profile` | `features/user/profile/user_profile_view.dart` | Account hub | "Developer Tools → Switch to Vendor Dashboard" calls `setTestRole('vendor')`; rest clean | 6 |

#### Vendor portal (~4–5)
| Route | File | Purpose | Top issues | Score |
| :--- | :--- | :--- | :--- | :---: |
| `/vendor` | `vendor/dashboard/vendor_dashboard_view.dart` | Vendor hub | Always shows verified badge; bell opens RFQ inbox; phone-only layout; 9–10px text | 4 |
| `/vendor/enquiries` | `vendor/enquiries/vendor_enquiries_view.dart` | Enquiries + quotation builder | Raw errors; default filter `pending` hides other states; 896-line dense dialog | 5 |
| `/vendor/bookings` | `vendor/bookings/vendor_bookings_view.dart` | Fulfilment & completion | Mobile-only; many status colours; harsh "Completion Rejected by Admin" UI | 5 |
| `/vendor/settlements` | `vendor/settlements/vendor_settlements_ledger_view.dart` | Payout ledger | 1,030 lines; heavy finance jargon; 10–11px text; desktop shows stretched phone UI | 4 |
| `/vendor/profile` | `vendor/profile/vendor_profile_view.dart` | Business profile editor | No AppBar/SafeArea; floating edit icon at fixed `top: 40`; raw URL entry for portfolio; paise/rupee ambiguity | 4 |
| `/vendor/availability` | `vendor/availability/vendor_availability_view.dart` | Hours/buffers/capacity | 985 lines busy screen; ops jargon; phone-only on desktop | 5 |
| `/vendor/rfqs` | `vendor/rfq/vendor_rfq_inbox_view.dart` | RFQ inbox + quote submit | "PRODUCTION RFQ INBOX", "ACTIVE PIPELINE VALUE"; 616 lines; raw status strings | 4 |
| Shell | `vendor/shell/vendor_shell_screen.dart` | Navigation | Bottom nav phone-style at every width, no `ResponsiveWebContainer` anywhere in vendor features | 4 |

#### Admin console (~4)
| Route / area | File(s) | Top issues | Score |
| :--- | :--- | :--- | :---: |
| `/admin` overview | `admin/admin_dashboard_screen.dart` | Private blue/purple palette not using `AppColors`; "OPS CONSOLE" label; 3 competing nav systems (drawer + bottom nav + tiles); "Events & Bookings 12 / 40" with no unit; failed metrics show 0s silently; no max-width | 4 |
| 21 tabs | `admin_*_tab.dart` (vendors, venues, events, bookings, payments, settlements, disputes, enquiries, allocations, cancellations, notifications, users, reviews, services, packages, locations, settings, audit logs, AI plans, AI recommendations, agent logs) | Filter rows overflow on phones; raw IDs/GSTIN/PAN/UIDs shown; 5–6 icon actions per list item; destructive actions without confirm; unmounted `admin_ai_recommendations_tab`; fake checklist in enquiries; "Assigned By (User ID)" etc raw ID forms | 4 |

### 2.2 Flutter cross-cutting problems (top 15)

| # | Severity | Problem | Evidence (representative) |
| :-: | :--- | :--- | :--- |
| 1 | High | Internal AI/agent jargon on customer screens | `user_planner_view.dart:486,498,509,687,1045,1698`; `agent_pipeline_tracker.dart:77,228-232`; `floating_ai_concierge.dart:125-129,171-184`; `agent_chat_panel.dart:135,342,487`; `ai_workspace_screen.dart:147,353` |
| 2 | High | Fake/hardcoded data shown as real | `event_detail_screen.dart:46-77,526,1040,1110-1116,1326-1352,1506,1600`; `live_operations_client_service.dart:9-13,44`; `user_home_view.dart:672,1012-1026` |
| 3 | High | Developer tools / sandbox disclaimers in customer UI | `user_profile_view.dart:244-257`; `whatsapp_link_screen.dart:620,701`; `booking_checkout_screen.dart:602-623`; `agent_chat_panel.dart:342` |
| 4 | High | Mobile overflow risks | `admin_vendors_tab.dart:72-108`; `admin_events_tab.dart:66-94`; `event_procurement_screen.dart:429-439`; fixed `mainAxisExtent` in listings (`vendor_listing_screen.dart:214`, `venue_listing_screen.dart:164`) |
| 5 | High | No desktop layout for vendor/admin | `vendor_shell_screen.dart:29-66`; zero `ResponsiveWebContainer` usages in `features/vendor`/`features/admin` |
| 6 | Med | Hardcoded colours bypass `AppColors` | `admin_dashboard_screen.dart:104-158`; `login_screen.dart:42,151`; `splash_screen.dart:58`; ~348 literal `Color(0x…)`, 158 `Colors.*Accent`, 58 deprecated `withOpacity` |
| 7 | Med | Tiny typography | 316 `fontSize <= 11`; `admin_dashboard_screen.dart:199,414`; `vendor_dashboard_view.dart:174,534`; `event_detail_screen.dart:958` |
| 8 | Med | Small tap targets / missing semantics | `user_shell_screen.dart:90-134`; `vendor_shell_screen.dart:71`; `agent_chat_panel.dart:515-518`; `floating_ai_concierge.dart:218`; `signup_screen.dart:405` |
| 9 | Med | Brand name inconsistency | "EVENTALOGY" in `splash_screen.dart:97`, `login_screen.dart:210`; "Eventalogy" in `signup_screen.dart:191`; `eventalogy_venue` id in planner |
| 10 | Med | Duplicate / misleading CTAs | `event_detail_screen.dart:277,295`; 3 overlapping new-event flows (`user_home_view.dart:36-53`, `create_event_sheet.dart:71-85`, planner packages); `vendor_dashboard_view.dart:30-36` bell → RFQ inbox |
| 11 | Med | Raw exceptions shown to users | `venue_listing_screen.dart:107`; `vendor_listing_screen.dart:122`; admin tabs; `login_screen.dart:136`; `customer_bookings_screen.dart:87` |
| 12 | Med | Silent failure → misleading zeros/defaults | `admin_dashboard_screen.dart:87-89`; `event_detail_screen.dart:159-197` |
| 13 | Med | Auth wall after planner work | `/planner` and `/ai-chat` are public routes (`app_router.dart:76-78`) but chat requires login → 5 steps then wall |
| 14 | Low/Med | Design system drift | `app_theme.dart:25-54` defines only 5 text styles; screens hand-roll styles/radii 8–24px; uppercase micro-headers everywhere |
| 15 | Low/Med | Small muted text contrast | `textSecondary #9CA3AF` at 9–11px on `surface #141416`; status colours as small text only |

### 2.3 Deep-dive: user-named screens

**Home (`user_home_view.dart`)**
- Header + 4-field brief bar + events strip + Curated Venues + Production Crews. Good responsive container; streams from Firestore.
- Problems: city/guest options are hardcoded; empty venues show a fake "The Grand Imperial Hall" placeholder while crews shows an empty state; no error state; two ways to start planning; "Verified" is only a 7px dot + tooltip; "5-Step Planner" jargon.

**Planner (`user_planner_view.dart`, `event_planner_screen.dart`)**
- 5 steps: type → location/space (catalog venue vs custom room + photos) → date/guests → budget → services/vision.
- Problems: sells "14-agent workspace" and "NBC 2016 fire exit width" to wedding clients; clickable step chips let users skip required fields; login needed at the end; step 2 is crowded; package screen ignores event type.

**Event Detail (`event_detail_screen.dart`)**
- 6 tabs: Specifications, Equipment BOM, Floorplan CAD, Life-Safety, Vendor Quotes, Run of Show.
- Problems: default demo BOM when workflow missing; Life-Safety shows fixed "5.40m / 22.8m / 114 Seconds" and "APPROVED" even with no artifact; Run of Show is fixed sample list; "SYNCING BACKEND CAD / LIVE BACKEND SPATIAL GEOMETRY" chips; both header buttons do the same thing; summary total uses default BOM.

**AI Chat / Workspace (`ai_workspace_screen.dart` + widgets)**
- Desktop split view; mobile tabs Event Plan / Assistant Chat.
- Problems: "14-AGENT ORCHESTRATION" tracker with DET/GATE/LLM mode pills; "Agents Running…", "Live AI Event Concierge"; 9.5–11px metadata chips; each artifact card has badges + preview + 2–4 buttons; "Inspect JSON" on 3D elevation; reset icon with no confirm; customer sees "PE/Admin technical review" wording.

**Admin (`admin_dashboard_screen.dart` + 21 tabs)**
- Ops console with drawer + bottom nav + horizontal pills; overview KPIs and tiles; tabs reuse a similar list+filter pattern.
- Problems: private colour palette; 3 nav systems; filter row overflow; raw DB identifiers; 6 icon buttons per vendor row; destructive actions without confirmation; some tabs unmounted or nested; forms ask for raw IDs.

---

## 3. Marketing website audit (`D:\Projects\Eventology-Website`)

### 3.1 Route map (26 `page.tsx` routes)

| Route | Real data or static | Top issues | Score |
| :--- | :--- | :--- | :---: |
| `/` | Mostly static + one API demo-chat | 851-line monolithic client page; 6 heavy motion widgets at once; hardcoded venue/category cards instead of catalog; "450+" vs "5,600+" venue counts; chat/lead capture only saves to localStorage | 6 |
| `/app` | Static gateway | Ignores `?brief=&item=` from `PlanWithAiModal`; inline iframe blocked by `X-Frame-Options: DENY`; hardcoded "61.3 MB", v1.1.0; 3 role cards all same URL | 6 |
| `/browse` | Real `/api/public/catalog` + fallback | API items link to `/browse/<id>` but detail page only has static IDs → 404s; API failure silently shows 6 static items while claiming 5,600; client re-filters server paginated data; URL state not updated on filter | 6 |
| `/browse/[id]` | Static catalogs only | 404 for every API listing; bare Next 404 (no `not-found.tsx`); no gallery/availability; CTA loses context | 5 |
| `/about` | Static 3-card shell | Home links "Full Story, Team & Timeline" but lands on 3 generic cards; existing team/timeline data unused | 5 |
| `/services` | Static shell | 3 cards only; repeats home section; MICE/egress jargon | 5 |
| `/careers` | Static shell | No roles, no form, no deadlines; only WhatsApp CTA | 4 |
| `/contact` | Fake submit | `handleSubmit` only sets local `submitted=true`; claims "received, reply within 2 hours"; legacy dark theme under white Navbar; phone number conflicts with `COMPANY_INFO`; orphaned (no nav link) | 3 |
| `/cost-estimator` | Static shell | Not an estimator at all — 3 static % cards; label says "Cost Estimate" | 3 |
| `/escrow` | Static + local slider | **No Navbar/Footer**; white h1 + slate-400 body on cream `#FAF8F5` → unreadable; unverifiable "India's first / cryptographically locked / RBI-regulated" claims | 3 |
| `/faqs` | Static shell | Not FAQs (3 cards only); literal markdown links `(/partner)` etc shown as text | 4 |
| `/packages/[id]` | Static + API fallback | Fetches whole catalog then looks in `data.packages`; API packages lose styling; invented benefits text | 6 |
| `/partner` | Static shell | Only CTA to `/studio/become-vendor`; no steps/form/pricing | 4 |
| `/pricing` | Static packages | Reuses packages section only — no comparison/fees/FAQ; "Pricing Bifurcation" jargon | 6 |
| `/privacy` | Static, has Navbar/Footer | Last updated 5 Mar 2025 (stale); Gmail + personal college email as contacts; brand flips Eventalogy/Eventology | 6 |
| `/releases` | Static, works | Developer-heavy jargon for general site; duplicates `eventology_web` 1:1 | 8 |
| `/resources/blog` | Static shell | No articles, dates, links; cards look clickable but aren't | 4 |
| `/resources/case-studies` | Static shell | No details/clients/images; unverifiable numbers | 4 |
| `/resources/templates` | Static shell | No files/downloads despite "Ready-to-Use" | 4 |
| `/support` | Static shell | Gmail support address; "response within 15 days"; no ticket form/FAQ link | 5 |
| `/team` | Static shell | No people/names/photos; unused existing team data | 5 |
| `/technology` | Static | **No Navbar/Footer**; white h1 + slate-400 on cream → unreadable; orphaned (no inbound links); dense jargon + fake formula | 3 |
| `/terms` | Static | **No Navbar/Footer**; white h1/slate-300 on cream → unreadable; only 4 sections; undefined `font-syne` | 3 |
| `/testimonials` | Static shell | Anonymous quotes, inconsistent with home testimonials | 4 |
| `/venues`, `/vendors` | Redirects | Redirect to `/browse?tab=…` and drop `q`; harmless | 8 |
| Root `layout.tsx` | Global | **No Navbar/Footer** (pages import them manually → 3 pages forgot); nested `<main>`; single global "Eventalogy International" metadata; no `metadataBase`, sitemap, robots, not-found; Google Fonts via blocking `<link>`; Syne used but never loaded | 5 |

### 3.2 Website cross-cutting problems (top 15)

1. **Critical — 3 unreadable pages:** `/escrow`, `/terms`, `/technology` use white/light-grey text on body cream `#FAF8F5` (≈1.05:1 contrast).
2. **Critical — root layout lacks Navbar/Footer:** `src/app/layout.tsx` wraps only `<AnalyticsProvider />` + `<main>`; pages mount chrome per page, so 3 pages omit it and nav remounts on every navigation.
3. **High — `/app` loses planner context:** `PlanWithAiModal` pushes `/app?brief=…&item=…`; `app/page.tsx` never reads `searchParams`.
4. **High — Studio iframe blocked:** `next.config.ts:20` sends `X-Frame-Options: DENY` to `/(.*)`, but `/app` embeds `/studio/index.html` in an iframe; `vercel.json` also sets `SAMEORIGIN` (conflicting).
5. **High — API listings link to 404 details:** `/browse` builds `/browse/<apiId>`, but `/browse/[id]` searches only static catalogs → `notFound()`; no `not-found.tsx`.
6. **High — fake contact form:** `src/app/contact/page.tsx:22-25` only sets local state; success copy claims a reply within 2 hours. `CallbackModal.tsx` is the same fake and unused.
7. **High — lead capture goes nowhere:** `DemoPlannerChat` and `PlanWithAiModal` save only in `localStorage` despite promising concierge follow-up.
8. **High — contradictory facts across pages:** venue counts 450+ vs 5,600+; vendor counts 3,248 vs 3,200; three different phone numbers; brand name Eventalogy vs Eventology.
9. **Medium — 14 of 26 routes are the same 3-card `SitemapPageShell`:** careers, FAQs, blog, case studies, templates, team, testimonials, partner, support, about, etc. promise content/actions that don't exist.
10. **Medium — orphan pages:** `/contact` and `/technology` have zero inbound links from nav/footer or other pages.
11. **Medium — SEO/metadata gaps:** only `/releases` exports its own metadata; no `metadataBase`, `sitemap.ts`, `robots.ts`, `not-found.tsx`, `error.tsx`; OG URL is the Vercel preview domain.
12. **Medium — `/browse` error handling:** API errors swallowed; totals stay 5,600/3,248; "Load More" always visible; client re-filters paginated results; URL query not updated.
13. **Medium — design tokens unused:** `tailwind.config.ts` defines brand colours, but TSX uses hundreds of arbitrary hex classes (`#B8860B`, `#D4AF37`, `#FFD700`, etc.); `font-syne` referenced but not configured; `next/image` barely used; Unsplash `<img>` tags.
14. **Medium — heavy home motion:** six scroll/auto-play widgets; scroll listener without rAF; autoplay carousels with no pause/reduced-motion support.
15. **Medium — trust/hygiene:** stale privacy date, Gmail/personal college email contacts, unverifiable escrow "RBI-regulated / India's first" claims, dead components (`CallbackModal`, `ScaleEstimator`).

### 3.3 Design-system summary (website)
- Two coexisting systems: (a) cream `#FAF8F5` + charcoal + gold `#B8860B` (most pages); (b) legacy dark `#0B0D12` + `#FFD700` (`contact`, `escrow`, `technology`, `terms`) — (b) breaks on cream where a wrapper was lost.
- 10+ gold shades with no semantic roles; two button styles; four radius conventions; small text (10–12px) common in buttons/labels.
- Accessibility gaps: no skip link; modals lack dialog roles/focus trap/Escape; nested `<main>`; low-contrast grey labels; hover-only dropdowns with no ARIA state.
- **`eventology_web` verdict:** it is a real, recent, working single-page Next.js MCP/connectors landing page (`#070709` + gold), not a placeholder. It duplicates the website's `/releases` + `/technology` content in a separate design language and splits SEO across `eventologyweb.vercel.app`, `eventology-website.vercel.app`, and `eventology.in`. **Recommendation: retire it and redirect to the main website `/releases` (port the connector directory first).**

---

## 4. Recommended redesign backlog & order (for user sign-off)

User decision: finish audit first, then agree the order. Suggested order below (~2 tracks can run in parallel: app fixes, website fixes; Antigravity free accounts can draft single screens while OpenCode implements/verifies).

### P0 — Quick wins (fast, low risk)
**Website**
1. Move Navbar/Footer into root layout; remove duplicate `<main>`.
2. Fix `/escrow`, `/terms`, `/technology` text/background contrast.
3. Read `?brief=&item=` in `/app` and forward or display; resolve iframe header conflict.
4. Make `/browse/[id]` work with API catalog data; add `not-found.tsx`; propagate `q`/`tab` URL state.
5. Wire `/contact` to a real endpoint (or WhatsApp handoff) or remove fake success claims; delete unused `CallbackModal`.
6. Add `metadata` export per page + `metadataBase: https://eventology.in`; add sitemap/robots.
7. Single source for phone/brand/counts; fix "Eventalogy" → "Eventology" copy.

**App**
8. Strip "14-agent / LangGraph / NBC / DET / GATE / 5-Step Planner" jargon and "LIVE BACKEND" labels.
9. Remove hardcoded BOM/life-safety/ROS fallback data; show clear "not generated yet" empty state and never default to "APPROVED".
10. Hide "Developer Tools / Switch to Vendor Dashboard", MCP key screen, and sandbox legal copy from customer profile/checkout.
11. Fix brand spelling on splash/login/signup; "Access Portal" → "Sign In"; proper button widget on signup submit.
12. Add confirm dialogs for destructive admin actions; wrap overflowing filter Rows.
13. Lock planner/AI chat behind sign-in before starting (or show sign-in prompt at launch).

### P1 — Feature-screen redesigns
1. **App Home / shell:** clean hero, real catalog options, one primary "Plan Event" CTA, consistent desktop/mobile nav.
2. **Planner:** user-friendly 5-step flow, validate before launch, custom space explained plainly, remove engineering jargon; fix package list filtering by event type.
3. **Event Detail:** data-driven tabs from workflow snapshot only; reconcile header CTAs; add per-tab empty/loading/error states.
4. **AI Chat / Workspace:** replace 14-node debug tracker with 4–5 plain progress steps; simplify artifact cards (1 preview + overflow menu); friendly chat errors/empty auth.
5. **Admin + Vendor portals:** shared tokens/components, responsive desktop layout, filter bar component, proper table/list patterns, confirmation dialogs, remove raw DB fields/IDs from main text.
6. **Auth/onboarding:** one primary form + "more options" sheet; unify vendor signup and `/become-vendor`.
7. **Website UI:**
   - Replace `SitemapPageShell` pages with real templates: content pages, resources with detail routes, partner form.
   - Rebuild `/` as server components; catalog from API; limit motion widgets; use `next/image`.
   - Unify design tokens/buttons/cards under one cream/gold system; delete legacy dark theme.
   - Decide/implement `eventology_web` retirement + redirect.
8. **Accessibility & typography pass:** minimum 12px labels, 44px tap targets, focus states, ARIA labels for icon buttons/switchers, contrast audit.

---

## 5. Evidence notes & limitations

- All findings are from reading code; no browser screenshots or runtime checks yet. Visual run/verification should be done before implementing redesigns (and to catch layout bugs not visible in code).
- Representative line references come from the audit snapshot; code may shift after edits.
- Existing `design_audit/AI_COMPONENTS_AUDIT.md` and `SYSTEM_BLUEPRINT.md` gap list are partly stale (several items fixed since 17 Dec); trust this report for current UI state.
- Next step after user picks order: implement P0 quick wins first (low risk, visible improvement), then redesigns screen-by-screen using installed design skills and Antigravity drafts for exploration.
