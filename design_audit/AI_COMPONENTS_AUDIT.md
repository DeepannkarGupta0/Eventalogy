# AI-Generated UI & Copy Audit (`Eventology-Website` + `eventology_app`)

This report catalogs AI-looking, Antigravity-added, and generic SaaS ("AI slop") components, badges, icons, metrics, and copy blocks across:
1. **Marketing Website:** `D:\Projects\Eventology-Website\src`
2. **Flutter Web / Mobile Studio App:** `eventology_app\lib`

Every item includes exact file paths, line numbers, what is currently there, why it looks AI-generated, and how to make it authentic and human-crafted.

---

## 1. Common "AI Slop" & AI-Generated UI/Copy Patterns (Reference)

Based on web design and UX analyses of LLM/vibe-coded sites (v0, Bolt, Lovable, Claude/GPT-generated UIs), the strongest "AI-built" tells are:
1. **Sparkle & Magic Icons (`Sparkles`, `Icons.auto_awesome_rounded`, `✨`, `🤖`):** Used as decoration on buttons, badges, and section headers—even when the underlying feature is a normal form, bidding list, or callback request.
2. **Eyebrow Pill Chips:** Uppercase, letter-spaced micro-badges sitting above headlines (`FULL-SERVICE EVENT CONCIERGE`, `FLAGSHIP ENTERPRISE EVENT PLATFORM`, `5-STEP AI PRODUCTION PLANNER`).
3. **Engineering/AI Jargon Exposed to End Users:** Exposing internal architecture buzzwords (`Deterministic`, `14-Agent LangGraph Orchestration`, `Multi-Agent & Spatial Systems`, `SAT 2D Spatial Polygon Collision Detection`, `OpenCV Morphological Blueprint Vectorizer`) to wedding/event hosts instead of plain, human outcomes.
4. **The "Anti-AI Theater" Contradiction:** Copy that claims *"eliminates conversational AI theater"* (`technology/page.tsx`, `user_home_view.dart`) right alongside a floating *"AI Event Chat"* / *"Live AI Event Concierge"* and *"Start 5-Step AI Planner"*.
5. **Simulated / Hardcoded AI Chatbots:** Hero chat widgets (`DemoPlannerChat.tsx`) that run `generateDemoReply()` with canned strings pretending a multi-agent system just analyzed the user's prompt.
6. **Uniform 3- or 4-Column Card Grids:** Identical-height rounded cards with a small icon box, uppercase tag, bold title, and 2-line description.
7. **Unverified / Inflated Metrics & Overused Em Dashes (`—`):** Bold claims like `1,200+ Curated Luxury Events`, `100% Milestone Escrow Security`, `4.95 / 5 Verified Client Satisfaction`, `5,600+ venues`, `3,248+ partners`, `24/7`, and heavy `—` em-dash clause stitching across marketing copy.

---

## 2. Website Audit (`D:\Projects\Eventology-Website\src`)

### A. AI-Looking Components & Interactive Widgets

| Component | File & Lines | What It Does / Shows | Why It Looks AI-Generated | Recommendation |
|---|---|---|---|---|
| **Fake AI Hero Chat (`DemoPlannerChat`)** | [DemoPlannerChat.tsx](file:///D:/Projects/Eventology-Website/src/components/DemoPlannerChat.tsx#L34-L86), [#L226](file:///D:/Projects/Eventology-Website/src/components/DemoPlannerChat.tsx#L226), [#L344-L347](file:///D:/Projects/Eventology-Website/src/components/DemoPlannerChat.tsx#L344-L347) | Simulates a chat with hardcoded `generateDemoReply()` responses mentioning `"our engineering agents"` (L51), `"Our multi-agent planner"` (L60), `"Event Concierge"` (L226), and `"unlock full AI planning"` / `"unlock unlimited AI planning messages"` (L344, L347). | Classic fake-AI lead-capture chat widget with canned replies masquerading as multi-agent intelligence. | **Remove or replace** with a straightforward, honest 3-field event brief form (Event Type, City, Guest Count) or direct WhatsApp/callback intake. |
| **Direct-to-AI Modal (`PlanWithAiModal`)** | [PlanWithAiModal.tsx](file:///D:/Projects/Eventology-Website/src/components/PlanWithAiModal.tsx#L15-L100) | Named `PlanWithAiModal` (referenced as `DIRECT-TO-AI PLANNER MODAL` in `page.tsx:74`). Collects Name/Email/Phone in `localStorage` and redirects to `/app?brief=...`. | Misleadingly named "Plan with AI" when it is actually a localStorage lead-gate modal before opening `/app`. | **Rename** to `StartPlanModal` / `EventBriefModal` and remove AI framing. |
| **Scale Estimator (`ScaleEstimator`)** | [ScaleEstimator.tsx](file:///D:/Projects/Eventology-Website/src/components/ScaleEstimator.tsx#L26-L38) | Eyebrow pills `REAL-TIME LOGISTICS & SAFETY ESTIMATOR`, `NBC 2016 FORMULA`; heading **`Deterministic Scale & Fire Safety Proofs`** (L34); dark gradient box with 4 identical metric cards. | `"Deterministic ... Proofs"` + monospace uppercase pill badges + 4-card SaaS metric grid is peak Antigravity/LLM tech-slop copy. | **Rewrite heading & badges** in plain language (e.g., *"Guest Capacity & Space Calculator"*) or remove if too technical for event hosts. |
| **3D Depth / Scroll Story / Drum (`DepthFrame3D`, `ScrollStory3D`, `CredoDrum3D`)** | [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L170-L181), [ScrollStory3D.tsx](file:///D:/Projects/Eventology-Website/src/components/ScrollStory3D.tsx#L18-L91) | 3D tilt frame around the fake chat, scroll-driven 3D rotating card (`THE BRIEF` / `THE VENUE MATCH` / `THE ENGINEERING` / `THE ESCROW`), and 3D credo drum. | Heavy AI-generated SaaS landing page theatrics; `ScrollStory3D` includes fake/sample telemetry like `"68.4 kW Load Balanced"`, `"88.2 dBA"`, `"5,600+ venues"`. | **Simplify or remove** `DepthFrame3D` + `ScrollStory3D` fake spec cards; replace with real event photos and verified case-study numbers. |

---

### B. Overused Sparkle Icons, Badges & Pills

| Location | Exact Element | Recommendation |
|---|---|---|
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L30) | Imports `Sparkles` from `lucide-react`. | Remove `Sparkles` import and all usages below. |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L684) | `<Sparkles className="h-4 w-4" />` used as the icon for **"Direct Reverse Vendor Bidding"**. | Replace with a grounded icon (e.g., `FileText` or `Handshake`) or remove. |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L863-L866) | `<Sparkles className="h-4 w-4" />` inside pill **`FULL-SERVICE EVENT CONCIERGE`**. | Remove `Sparkles` icon and eyebrow pill; use a clean section heading. |
| [CallbackModal.tsx](file:///D:/Projects/Eventology-Website/src/components/CallbackModal.tsx#L4), [#L49-L52](file:///D:/Projects/Eventology-Website/src/components/CallbackModal.tsx#L49-L52) | `<Sparkles className="h-3.5 w-3.5" />` inside pill **`Event Concierge`** on a standard callback form. | Remove `Sparkles` icon and pill chip; keep the clean modal title *"Request a Callback"*. |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L657-L660) | Pulsing green dot pill: `animate-pulse` + **`The Eventalogy Digital Studio`**. | Remove pulsing "live status" dot and generic eyebrow pill. |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L723-L733) | Fake macOS browser window traffic-light dots (`red-400`, `amber-400`, `emerald-400`) + `app.eventology.in/studio` + `STUDIO ACTIVE` badge. | Classic AI-generated SaaS mockup chrome; replace with an actual screenshot of the app or remove. |

---

### C. AI Buzzwords, Robotic Phrasing & Unverified Metrics

| File & Line | Current Copy | Issue |
|---|---|---|
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L186-L201) | `1,200+ Curated Luxury Events`, `450+ Handpicked Palaces & Arenas`, `100% Milestone Escrow Security`, `4.95 / 5 Verified Client Satisfaction` | Unverified/inflated SaaS-style trust strip metrics (also contradicts `5,600+ venues` elsewhere). |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L609) | `"...message our WhatsApp bot."` | Explicitly calls human/WhatsApp support a "bot". Change to *"message our team on WhatsApp"*. |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L665) | `"When you launch our web app, you unlock the complete operational command center."` | AI cliché (*"unlock the complete operational command center"*). |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L689) | `"...saving you up to 25%."` | Generic unverified percentage claim. |
| [page.tsx](file:///D:/Projects/Eventology-Website/src/app/page.tsx#L715) | `"100% Free to Explore • Zero Installation"` | Generic SaaS micro-copy. |
| [about/page.tsx](file:///D:/Projects/Eventology-Website/src/app/about/page.tsx#L8-L12) | `"deterministic safety screening"`, `"5,600+ Venues ... across 698 Indian locations"`, `"3,248+ Partners"` | `"deterministic"` buzzword + suspiciously specific unverified counts (`5,600+`, `698`, `3,248+` — repeated in `Navbar.tsx:19`). |
| [team/page.tsx](file:///D:/Projects/Eventology-Website/src/app/team/page.tsx#L11-L12) | `"Multi-Agent & Spatial Systems"`, `"Building deterministic safety checks, 2D schematics, and seamless cross-platform planning tools."`, `"24/7 WhatsApp & Studio Support"` | `"Multi-Agent"`, `"deterministic"`, `"seamless"`, `"24/7"`. |
| [careers/page.tsx](file:///D:/Projects/Eventology-Website/src/app/careers/page.tsx#L12) | `"Work on Next.js, TypeScript, LangGraph multi-agent pipelines, and Flutter cross-platform apps."` | Exposes `LangGraph multi-agent pipelines` buzzword on public careers card. |
| [technology/page.tsx](file:///D:/Projects/Eventology-Website/src/app/technology/page.tsx#L20-L115) | `"Proprietary Engineering Architecture"`, **`Deterministic Mathematical Solvers & Life-Safety Proofs`**, `"eliminates conversational AI theater"`, `"OpenCV Morphological Blueprint Vectorizer"`, `"SAT 2D Spatial Polygon Collision Detection"`, `"Deterministic scoring ranking bids..."` | Heavy academic/LLM-generated deep-tech jargon page that contradicts the AI chat/planner on the rest of the site. |
| [contact/page.tsx](file:///D:/Projects/Eventology-Website/src/app/contact/page.tsx#L77-L79) | `"24/7 Field Logistics Hotline"` / `"reach technical arbitration 24/7"` | Overstated `"24/7"` & `"technical arbitration"` phrasing. |
| [legacySiteData.ts](file:///D:/Projects/Eventology-Website/src/data/legacySiteData.ts#L124), [#L140](file:///D:/Projects/Eventology-Website/src/data/legacySiteData.ts#L140) | `"orchestrated end-to-end"`, `"Built for scale — ..."` | AI buzzwords (`orchestrated`, `Built for scale`) + em-dash phrasing across site data. |

---

## 3. Flutter App Audit (`eventology_app\lib`)

### A. Shell, Navigation & Footer

| File & Lines | Current Element / Copy | Why It Looks AI-Generated | Recommendation |
|---|---|---|---|
| [main.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/main.dart#L42) | `title: 'Eventology \| Deterministic Event Production & Marketplace Platform'` | `"Deterministic"` in the browser tab title. | Change to `'Eventology | Event Venues, Vendors & Planning'`. |
| [web_nav_bar.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/core/widgets/web_nav_bar.dart#L164-L165) | `label: '5-Step AI Planner'`, `icon: Icons.auto_awesome_rounded` | Sparkle icon + `"AI Planner"` in primary top nav. | Rename to `'Event Planner'` with `Icons.event_note_outlined` or `Icons.edit_calendar_outlined`. |
| [user_shell_screen.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/shell/user_shell_screen.dart#L73) | `_buildNavItem(2, Icons.auto_awesome_rounded, 'AI Planner')` | Sparkle icon + `"AI Planner"` in mobile bottom nav. | Rename to `'Planner'` with a calendar/checklist icon. |
| [web_footer.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/core/widgets/web_footer.dart#L150) | `'The deterministic event engineering and production marketplace. Built on mathematical spatial solvers, NBC 2016 life safety proofs, and institutional 25/50/25 milestone escrow.'` | Robotic, jargon-heavy footer blurb. | Replace with plain, human copy about booking verified venues, production crews, and milestone escrow. |

---

### B. Client Home View (`user_home_view.dart`)

| File & Lines | Current Element / Copy | Issue |
|---|---|---|
| [user_home_view.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/home/user_home_view.dart#L312-L352) | Eyebrow pill chips: **`FLAGSHIP ENTERPRISE EVENT PLATFORM`** and **`NBC 2016 COMPLIANT`** | Classic AI-generated hero pill chips. |
| [user_home_view.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/home/user_home_view.dart#L357-L368) | **`The Deterministic Event Production & Engineering Platform`** + *"Institutional event architecture... mathematical spatial solvers..."* | Jargon-heavy AI-written hero headline & subtitle. |
| [user_home_view.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/home/user_home_view.dart#L380-L406) | Primary CTA: `Icons.auto_awesome_rounded` + **`Start 5-Step AI Planner`**; Secondary CTA: `Icons.hub_rounded` + **`Open 14-Agent Workspace`** | Exposes `"14-Agent Workspace"` and `"5-Step AI Planner"` + sparkle icon right in the hero. |
| [user_home_view.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/home/user_home_view.dart#L413-L476) | **`Core Engineering Primitives`** — *"Zero conversational AI theater or speculative guesswork."* + 4 uniform dark cards (`OPENCV ENGINE`, `NBC 2016 PART 4`, `60s BLIND RFQ`, `ESCROW LEDGER`). | Directly contradicts the hero's `"AI Planner"` & `"14-Agent Workspace"` buttons; 4 identical SaaS-template cards. |

---

### C. Planner, AI Workspace, Agent Pipeline & Floating Concierge

| File & Lines | Current Element / Copy | Issue |
|---|---|---|
| [user_planner_view.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/planner/user_planner_view.dart#L277-L297) | Eyebrow: **`5-STEP AI PRODUCTION PLANNER`**; Heading: **`Answer 5 Quick Questions → Activate All 14 Agents`**; Body: *"Once submitted, our Orchestrator runs Planning, Parallel Venue/Vendor/Service search..."* | Exposes internal backend agent graph (`Activate All 14 Agents`, `Orchestrator`) to end users. |
| [floating_ai_concierge.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/widgets/floating_ai_concierge.dart#L125-L173) | Floating pill with `Icons.auto_awesome_rounded`, labels **`Agents Running...`**, **`Resume AI Plan`**, **`AI Event Chat`**, and header **`Live AI Event Concierge`** / **`14-Agent LangGraph Workspace`**. | Floating AI chatbot badge + LangGraph implementation details exposed in UI. |
| [ai_workspace_screen.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/screens/ai_workspace_screen.dart#L105), [#L145](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/screens/ai_workspace_screen.dart#L145), [#L283](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/screens/ai_workspace_screen.dart#L283), [#L298](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/screens/ai_workspace_screen.dart#L298) | `Icons.auto_awesome_rounded`, tab **`Plan & 14 Agents`**, `Icons.auto_awesome_motion_rounded`, and empty-state copy listing all agent names (*"As Orchestrator, Intake, Planning, Venue/Vendor/Service search..."*). | Exposes internal 14-agent pipeline to the customer. |
| [agent_pipeline_tracker.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/widgets/agent_pipeline_tracker.dart#L78-L92), [#L232-L301](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/widgets/agent_pipeline_tracker.dart#L232-L301) | Header **`14-AGENT LANGGRAPH ORCHESTRATION`**, `'Active Node: ...'`, `'X / 14 Agents Executed'`, `'X / 14 agents ready'`, and `'Deterministic'` mode chips. | Pure developer/Antigravity debug UI shown to end users. Should be removed from client UI or replaced with simple user-facing progress (*"Checking venue availability..."*, *"Building budget estimate..."*). |
| [agent_chat_panel.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/widgets/agent_chat_panel.dart#L133), [#L215](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/widgets/agent_chat_panel.dart#L215) | `"Our 14-agent planner requires an authenticated session..."` + `Icons.auto_awesome` icon. | Mentions `"14-agent planner"` + sparkle icon. |
| [agent_workflow_models.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/user/ai/models/agent_workflow_models.dart#L1-L302) | Defines all 14 LangGraph node labels (`Orchestrator`, `Event Intake Architect`, `Service Catalog Resolver`, `Deterministic` modes). | Internal architecture model driving the client-facing `"14-Agent"` UI. |

---

### D. Admin AI/Agent Tabs (`features/admin/`)

- [admin_agent_logs_tab.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/admin/admin_agent_logs_tab.dart) — Agent execution logs viewer.
- [admin_ai_plans_tab.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/admin/admin_ai_plans_tab.dart) — AI plans viewer.
- [admin_ai_recommendations_tab.dart](file:///C:/Users/Admin/.gemini/antigravity/worktrees/Eventology/eventology_system_documentation/eventology_app/lib/features/admin/admin_ai_recommendations_tab.dart) — AI recommendations viewer.
*(Note: Internal admin tooling for inspecting backend logs is reasonable to keep for ops, but any user-facing `"AI"` / `"14-Agent"` branding in client/vendor screens should be stripped.)*

---

## 4. Prioritized Cleanup Checklist

1. **High Priority (Immediate Authenticity Win):**
   - Remove/replace `DemoPlannerChat.tsx` (fake AI hero chat) and `PlanWithAiModal.tsx` AI naming on the website.
   - Strip all `Sparkles` (`lucide-react`) and `Icons.auto_awesome*` (Flutter) icons across `page.tsx`, `CallbackModal.tsx`, `web_nav_bar.dart`, `user_shell_screen.dart`, `user_home_view.dart`, `floating_ai_concierge.dart`, `ai_workspace_screen.dart`, and `agent_chat_panel.dart`.
   - Remove all `"14-Agent"`, `"LangGraph"`, `"Orchestrator"`, and `"Deterministic"` copy from user-facing screens (`user_home_view.dart`, `user_planner_view.dart`, `agent_pipeline_tracker.dart`, `floating_ai_concierge.dart`, `main.dart`, `web_footer.dart`, `ScaleEstimator.tsx`, `technology/page.tsx`, `about/page.tsx`, `team/page.tsx`).
2. **Medium Priority (De-Slopify Layout & Trust):**
   - Audit and reconcile/remove unverified metrics (`1,200+`, `450+`, `4.95 / 5`, `5,600+`, `3,248+`, `698`, `24/7`, `up to 25%`) so every number on the site is real and consistent.
   - Remove eyebrow pill chips (`FULL-SERVICE EVENT CONCIERGE`, `FLAGSHIP ENTERPRISE EVENT PLATFORM`, `REAL-TIME LOGISTICS & SAFETY ESTIMATOR`, `STUDIO ACTIVE` macOS window chrome).
   - Remove `"WhatsApp bot"` phrasing in `page.tsx:609`.
3. **Low Priority (Copy Polish):**
   - Reduce em-dash (`—`) overuse and corporate/AI buzzwords (`unlock`, `orchestrated`, `seamless`, `built for scale`, `command center`) across `page.tsx`, `legacySiteData.ts`, `ScrollStory3D.tsx`, and `team/page.tsx`.
