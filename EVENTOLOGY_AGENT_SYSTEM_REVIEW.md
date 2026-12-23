# Eventology Agent System Review (My Own Map + Quality Check)

**Date:** 22 December 2026  
**Repo reviewed:** `D:\Projects\Eventology` (commit `53a44a2`, branch `main`)  
**Method:** Read-only review of the code and the existing markdown docs. No builds, no tests, no edits to code.  
**Prior audits referenced:** `design_audit/AGENTIC_WORKFLOW_AUDIT.md` (17 Dec 2026), `design_audit/_part_graph_audit.md`, `SYSTEM_BLUEPRINT.md`, `EVENTOLOGY_MASTER_SYSTEM_DOCUMENTATION.md`, `architecture_specifications/eventology_agent_contracts.md`, `architecture_specifications/database_and_payments_handover.md`.

---

## 1. Verdict at a glance

**Short version:** The agent system is a real, well-shaped multi-agent workflow with a strong deterministic engineering core and real human sign-off gates. It is not a demo. But the LLM layer around it still has trust problems: some "engineering inputs" are guessed, some success paths are silently empty, and one state bug can trap a workflow after the user changes requirements. Good prototype to early-production base. Not yet safe for unsupervised real bookings.

| Area | Score | Why |
| :--- | :---: | :--- |
| Overall agent system | **6.3 / 10** | Strong skeleton, real engines, real interrupts. Needs hardening in data honesty and failure handling. |
| Architecture & graph design | 8 / 10 | 14-node LangGraph, clean hub-and-spoke, parallel fan-out, checkpointer, reset sentinel, HITL interrupts. |
| Runtime correctness of orchestration | 5.5 / 10 | Reassessment invalidation can deadlock; stale holds can never be cleared; retry counter never resets. |
| Intake agent | 7 / 10 | Natural prompt, structured output, forced tool retry, custom space extraction. Regex fallback can grab wrong "location". |
| Planning agent | 7 / 10 | Real plan + brief artifact, role-routed model, failure gate. Visual is a single image with heuristic settings. |
| Specialist search (venue/vendor/service) | 5 / 10 | Good tool loops and failure gates, but city filtering is not implemented in the tools. |
| Availability & budget | 4.5 / 10 | Availability is a mechanical LLM wrapper. Budget invents electrical/rigging specs with no provenance. |
| Engineering verification & life safety | 7.5 / 10 | Genuinely impressive deterministic core with fail-closed rules and disclaimers. Some attached "physics" outputs use hard-coded placeholder inputs. |
| Human approval & technical sign-off | 8 / 10 | Real `interrupt()`, server-side reviewer authorization, artifact version lock, replay protection, ownership checks. |
| Booking & communication execution | 4 / 10 | Silent empty-success path in booking; writes depend fully on the LLM; no payment/escrow tie-in. |
| Data honesty / provenance | 4.5 / 10 | Great inside engineering artifacts, weak at the budgetâ†’engineering handoff and in the optional multi-physics audit. |
| MCP server + skill + omnichannel | 7.5 / 10 | 22 scoped MCP tools, two-step checkout, stdio bridge, WhatsApp/Instagram bridges. Small auth/ownership gaps. |
| Flutter AI workspace integration | 6.5 / 10 | Artifact previews/exports now wired to real backend data, but customer UI still shows internal "14-agent" jargon. |
| Docs accuracy vs code | 5 / 10 | Blueprint Â§3 is accurate; its gap list is stale. Master doc Â§6 describes agents that do not exist. |

---

## 2. My map of the system (as built)

### 2.1 Entry points

| Entry | File | What it does |
| :--- | :--- | :--- |
| Flutter 5-step planner / AI chat / floating concierge | `eventology_app/lib/features/user/ai/` â†’ `POST /api/agent/chat/stream` | Streams SSE updates, approvals, technical sign-offs. Uses `AgentSessionController` + `AgentApiService`. |
| REST sync chat | `POST /api/agent/chat` â†’ `agent_routes.ts:732` | Same graph, no streaming. |
| Approve plan | `POST /api/agent/approve` and `/approve/stream` â†’ `agent_routes.ts:834, 874` | Resumes the interrupt in `approval_agent` via `Command({ resume })`. Verifies workflow owner. |
| Technical sign-off | `POST /api/agent/technical-reviews/sign-off` â†’ `agent_routes.ts:922` | Verifies reviewer role on the server, checks artifact version, resumes `technical_review_agent`. |
| WhatsApp / Instagram / omnichannel | `whatsapp_agent_bridge.ts`, `instagram_agent_bridge.ts`, `channel_conversation_service.ts`, `omnichannel_routes.ts` | Same graph, keyed by linked external identity. Approval by text ("yes"/"approve"). |
| MCP clients (Claude, OpenCode, etc.) | `/mcp` â†’ `mcp_routes.ts` + `mcp_tool_registry.ts` | 22 tools: discovery, deterministic engineering, `plan_event_with_agent`, two-step checkout. Auth by `evt_mcp_...` scoped API key or Firebase token. |
| OpenCode skill | `skills/eventology-planner/SKILL.md` + `configs/*.json` | Teaches an external agent to use the MCP tools in order. |
| Stdio MCP bridge | `packages/eventology-mcp/src/index.ts` | Forwards a local MCP client to the remote `/mcp` endpoint. |

### 2.2 The LangGraph flow (14 nodes)

Defined in `eventology_backend/src/graph/index.ts` (nodes registered L67â€“114, routing L30â€“64). State schema in `src/graph/state.ts`.

```mermaid
flowchart TD
    START([START]) --> O[orchestrator_agent]
    O -->|!intakeComplete| I[event_intake_agent]
    I --> O
    O -->|!eventPlan| P[event_planning_agent]
    P --> O
    O -->|specialist_search via Send[]| V[venue_agent]
    O -->|Send[]| VD[vendor_agent]
    O -->|Send[]| S[service_agent]
    V --> O
    VD --> O
    S --> O
    O -->|specialists done| A[availability_agent]
    A --> O
    O -->|availability done| B[budget_agent]
    B --> O
    O --> E[engineering_verification_agent]
    E --> O
    O -->|active holds & none rejected| T[technical_review_agent<br/>interrupt]
    T --> O
    O -->|no active holds| L[logistics_agent]
    L --> O
    O -->|no approval yet| AP[approval_agent<br/>interrupt]
    AP --> O
    O -->|approved & no holds| BK[booking_agent]
    BK --> O
    O --> C[communication_agent]
    C --> END([END])
```

Key facts:
- **Hub-and-spoke:** every agent returns to `orchestrator_agent`, which picks the next node with deterministic `if/else` logic (`orchestrator_agent.ts:446â€“521`) after an optional LLM reassessment when the user sends a new message (`orchestrator_agent.ts:168â€“338`).
- **Parallel search:** `orchestratorRoute` uses LangGraph `Send[]` to run venue, vendor, service agents in parallel (`graph/index.ts:34â€“43`).
- **Two human pauses:** `technical_review_agent` (engineering holds) and `approval_agent` (customer booking approval) call `interrupt()` and wait for a checkpointed resume.
- **Hard booking gate:** `approvalStatus === "approved"` is required in both the orchestrator routing (`orchestrator_agent.ts:466â€“475`) and inside `booking_agent.ts:56â€“63`. Technical holds also block approval and booking.
- **Persistence:** `FirestoreCheckpointer` stores every step at `_agent_checkpoints/{thread_id}/checkpoints` and `.../writes` (`firestore_checkpointer.ts`). In production `FIREBASE_SERVICE_ACCOUNT` is mandatory (`graph/index.ts:22â€“25`).

### 2.3 State map (important fields)

`GraphState` (`state.ts:367â€“481`):
- Identity/version: `workflowId`, `conversationId`, `userId`, `eventId`, `stateVersion`, `changeLog`.
- Conversation: `userMessage`, `conversationHistory`, `eventRequirements` (now includes `spaceMode` and `customSpace`), `intakeComplete`, `pendingQuestions`, `missingInformation`.
- Planning/search: `eventPlan`, `aiPlanId`, `resolvedServiceIds`, `resolvedPackageIds`, `candidateVenues`, `candidateVendors`.
- Availability/budget: `availabilityResults`, `vendorAvailabilityResults`, `availableVenueIds`, `availableVendorIds`, `budgetBreakdown`, `budgetSufficient`, `pricingResults`, `recommendations`, `selectedVenueId`, `selectedVendorIds`.
- Governance: `pendingApprovals`, `approvalStatus`, `technicalReviews`, `technicalReviewStatus`, `artifacts` (max 512 KB per artifact, merged by `artifactId`), `completedTasks`, `failedTasks`, `retryCount`, `workflowStatus`, `agentHistory`, `metadata`.

Reducers worth knowing:
- `artifactsReducer` (`state.ts:210â€“285`): merge by ID, version bump, 512 KB cap.
- `technicalReviewsReducer` (`state.ts:291â€“318`): merge by `holdId` only. **Cannot remove a hold.**
- `taskListReducer` (`state.ts:349â€“363`): union by default, but if `RESET_LIST_SENTINEL` is first, replaces the list. This is the fix for stale `completedTasks` and stuck `failedTasks`.
- `metadata` merges shallowly; `conversationHistory` uses LangChain's `messagesStateReducer`.

### 2.4 LLM layer & model routing

`src/llm/provider.ts`:
- Primary: OpenRouter via `ChatOpenAI` with `OPENROUTER_API_KEY`.
- Fallback: Google Gemini (`ChatGoogleGenerativeAI`) on 429/5xx/rate-limit errors, wrapped through a Proxy that preserves `bindTools` / `withStructuredOutput` (L57â€“147).
- Role-based routing (L19â€“55): `chat`, `planning`, `engineering`, `budget`, `fast` map to different env-configured models with defaults (`anthropic/claude-3.5-sonnet` for planning, `google/gemini-2.0-flash-001` for fast, etc.).

Who calls the LLM (current code):
- `orchestrator_agent` (reassessment, **no role passed**), `event_intake_agent` (chat), `event_planning_agent` (planning), `venue_agent` / `vendor_agent` / `service_agent` / `availability_agent` (fast), `budget_agent` (budget), `booking_agent` (default role, no role passed), `communication_agent` (chat).
- Fully deterministic nodes: `engineering_verification_agent`, `technical_review_agent`, `logistics_agent`, `approval_agent` (no LLM calls).

### 2.5 LLM tool surface (all are Firestore reads/writes wrapped as LangChain tools)

| Tool file | Tools | Notes |
| :--- | :--- | :--- |
| `tools/venues.ts` | `search_venues`, `get_venue_details`, `get_venue_pricing` | City input is accepted but **not used** in the query (`L10â€“14`). Returns `locationId`, not city name. |
| `tools/vendors.ts` | `search_vendors_by_service`, `get_vendor_details`, `get_vendor_pricing` | City filter is **commented out** (`L30â€“31`). |
| `tools/services.ts` | `get_all_categories`, `get_services_by_category`, `get_packages`, `get_package_pricing`, `get_event_types`, `get_locations` | Straight catalog lookups. |
| `tools/availability.ts` | `check_venue_availability`, `check_vendor_availability` | Delegates to `availabilityService.checkAvailability`. |
| `tools/bookings.ts` | `create_event`, `create_enquiry`, `create_booking`, `create_allocation`, `create_notification` | Real Firestore writes. `create_booking` runs a transaction with reservation and sets `status: "confirmed"`, `paymentStatus: "unpaid"` (`L118â€“119`). |
| `tools/visual_generation.ts` | `generate_concept_visual` | Not bound to any graph node; used only by MCP (`mcp_tool_registry.ts:637`). |

### 2.6 Deterministic engines called directly by agents

- `engineering_verification_agent` (1,883 lines, biggest piece) pulls venue technical profile through `VenueTechnicalIngestionService`, runs:
  - `ElectricalPhysicsService` (single/three-phase loads, voltage drop, generator sizing),
  - `RiggingPhysicsService` (2-support static truss, 2-leg bridles),
  - `LifeSafetyPhysicsService` (NBC 2016 Part 4 egress check, doors, travel distance, exit width),
  - `MultiDisciplinePhysicsService`, `AcousticRaytracingService`, `WindLoadBallastService` (optional artifacts),
  - `SpatialLayoutGenerator`, `SpatialConstraintSolver`, `Spatial3DGenerator`, `AccessibilityService`, `DmxPatchService`, `RfCoordinationService` (optional artifacts),
  - `EngineeringHoldService` to convert failures or missing evidence into technical review holds.
- `logistics_agent` uses `CPMSchedulerService`, `VenueLogisticsService`, `RunOfShowService`.
- `EventCuratorOversightService.evaluateConsistency(state)` screens cross-domain conflicts before presenting approval to the customer (`approval_agent.ts:30â€“51`): density, catering count vs guest count, noise curfew, setup window, stale BOM/RFQ, stale schedule, technical holds, etc.

### 2.7 Side systems

- **MCP server** (`mcp_routes.ts`, `mcp_tool_registry.ts`): `MCP_TOOL_CATALOG` has 22 tools from `list_event_types` to `prepare_booking_checkout`. Scopes: `mcp:read`, `mcp:plan`, `mcp:write`. `prepare_booking_checkout` creates a `pending_approval` booking draft and a Studio checkout URL; it never charges. `plan_event_with_agent` invokes the same graph with default state (`mcp_tool_registry.ts:647â€“714`).
- **Skill** (`skills/eventology-planner/SKILL.md`): instructs external assistants how to call the MCP tools; ships config templates for Antigravity/Claude/Cursor/Gemini/Kimi/OpenCode.
- **Omnichannel**: WhatsApp/Instagram webhooks map to a linked user and call the same graph. Approval keywords: `APPROVE`, `APPROVE PLAN`, `approve_plan`; `channel_conversation_service.ts:291` also accepts `yes`, `approve`, or any message containing `confirm`.
- **Flutter workspace**: `ai_workspace_screen.dart` now renders artifact cards (concept image preview, inline text preview, interactive floorplan dialog, action bar with PDF / Draw.io / DXF / download), backed by `ArtifactActionService` (`eventology_app/lib/services/artifact_action_service.dart`) and live backend endpoints. Event detail screen resolves floorplans from workflow artifacts instead of the old static mock (`event_detail_screen.ts:777â€“905`).

---

## 3. Agent-by-agent scorecard

| # | Agent | Type | Score | What is good | What is weak / risky |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `orchestrator_agent` | Deterministic router + LLM reassessment | 6 / 10 | Clear deterministic routing; reassessment schema now includes `customSpace`; reset sentinel works; retries route to failed task; invalidation clears stage state. | Reassessment can silently skip if the LLM never calls the tool (`L208â€“226`). Does not pass a model `role`. Mutates `state` in place. Invalidation gaps (see Â§5). `retryCount` never resets. |
| 2 | `event_intake_agent` | LLM | 7.5 / 10 | Natural concierge prompt, accepts custom event types/cities, forced tool-call retry, structured output, extracts `customSpace` via schema + regex heuristics, merges with existing requirements sensibly. | Regex location fallback can capture non-places ("in December") if the LLM misses location (`L154`). No hard sanity checks on budget vs guest count beyond prompt advice. |
| 3 | `event_planning_agent` | LLM | 7 / 10 | Role-routed `planning` model, tool-grounded, forced tool retry, clear failure gate, creates `ai_plans` record + brief artifact, custom-space aware prompt. | Concept visual is one image, driven by a heuristic category from event type; visual generation is now switched on for every new chat (see Â§5). |
| 4 | `venue_agent` | LLM | 5.5 / 10 | Clean custom-space short-circuit (`L33â€“74`); tool loop with forced submit retry and failure gate. | **City filter is ignored by `search_venues`**; result objects lack city; LLM shortlist IDs not verified against tool output. |
| 5 | `vendor_agent` | LLM | 5.5 / 10 | Good loop, failure gate, custom-space context in prompt. | **City filter ignored by tool**; `limit(15)` before filtering; no validation that returned vendor IDs/categories exist. |
| 6 | `service_agent` | LLM | 6.5 / 10 | Good resolution to Firestore IDs, forced retry + failure gate. | No validation that chosen service/category IDs exist; depends on LLM matching names. |
| 7 | `availability_agent` | LLM | 5 / 10 | Correctly handles custom space (`custom-client-space` always available); maps `serviceId` fallback. | It is an LLM wrapper around simple deterministic checks; no code guarantees every candidate was actually checked; LLM could omit or misreport candidates. `serviceId` may still end up empty. |
| 8 | `budget_agent` | LLM | 4.5 / 10 | Structured output, role-routed `budget` model, failure gate, builds BOM artifact, handles custom-space zero venue rent in prompt, keyword enrichment for specs. | **`enrichTechnicalSpecs` fabricates electrical/rigging specs from keywords with arbitrary constants** (`L61â€“111`). No check that the selected venue/vendors are actually in the available lists. No arithmetic check that line items sum to total. |
| 9 | `engineering_verification_agent` | Deterministic | 7.5 / 10 | Impressive depth: phase/voltage compatibility guards, breaker utilization, voltage drop, truss & bridle screening, NBC 2016 egress, provenance labels, explicit disclaimers, fail-closed screening rules, hold creation, versioning, graceful error artifact. | Some optional outputs (multi-physics audit, wind audit, stage/seating defaults) use **hard-coded sample inputs** instead of event data (Â§6). Relies on specs that budget agent may have invented. |
| 10 | `technical_review_agent` | HITL interrupt | 8 / 10 | Real `interrupt()`; re-validates reviewer authorization server-side; version lock; audit log; clean rejection handling. | One hold per resume; stale holds never clear (see Â§5). |
| 11 | `logistics_agent` | Deterministic | 6 / 10 | Real CPM, dock/elevator allocation, run-of-show, conflict aggregation, markdown artifact. | Many schedule times are hard-coded (`07:00` load-in, `18:00` doors, `19:00` start, always keynote + live music), and summary text says "prior to 22:00 IST" even if `curfewTime` is different (`L115â€“129, L168`). |
| 12 | `approval_agent` | HITL interrupt | 8 / 10 | Oversight screening before presenting; persisted task + audit fields; bounded artifact approval scope (only `event_brief` and `equipment_bom`); rejection completes cleanly. | If oversight blocks, returns `approvalStatus: none` with no completion counter; combined with stale-artifact bug this loops (see Â§5). |
| 13 | `booking_agent` | LLM | 4 / 10 | Hard approval gate; idempotency check when `createdBookingIds` already in state; safe date helper fixed. | **Silent empty-success fallback** when LLM never submits (`L162â€“171` still marks completed + success). No forced tool retry. Dead duplicate LLM binding (`L75`). No verification that approved venue/vendors were actually booked. Creates "confirmed" bookings with `unpaid` status. |
| 14 | `communication_agent` | LLM | 6 / 10 | Failure gate present, creates in-app notifications for customer + vendors. | Only in-app notifications (not email/SMS); failure sets `currentStage: completed` with `workflowStatus: error` (confusing but retry still works). |
| â€” | Legacy `agents/event_intake/agent.ts`, `agents/event_planning/agent.ts` | Dead code | â€” | Leftover simple versions, not imported by the graph. Should be archived. |
| â€” | `graph/routing.ts` | Dead code | â€” | Only imported by `architecture.test.ts`; not used at runtime. |

---

## 4. What got fixed since the 17 Dec audit (verified in current code)

These were real problems in `design_audit/AGENTIC_WORKFLOW_AUDIT.md` / `_part_graph_audit.md`. I checked current code and they are fixed:

1. `completedTasks` / `failedTasks` stage invalidation now works via `RESET_LIST_SENTINEL` and `taskListReducer` (`state.ts:349â€“363`, used at `orchestrator_agent.ts:318â€“319, 366, 426`).
2. `customSpace` is now modelled and wired end to end: state (`state.ts:7â€“34`), intake (`event_intake_agent.ts:9â€“17, 43â€“99, 167â€“195`), reassessment (`orchestrator_agent.ts:62â€“103`), planning brief (`event_planning_agent.ts:28â€“30, 158â€“180`), venue skip (`venue_agent.ts:33â€“74`), availability (`availability_agent.ts:35â€“38, 151â€“153`), budget zero-venue-rent (`budget_agent.ts:120â€“131, 234â€“241`), engineering ftâ†’m (`engineering_verification_agent.ts:132â€“162, 255â€“274`), logistics notes (`logistics_agent.ts:208â€“211`).
3. `conversationHistory.push()` crash in unsupported-modification branch is gone (now assigns array, `orchestrator_agent.ts:229â€“234`).
4. Partial `specialist_search` deadlock fixed: orchestrator dispatches only missing specialists or advances when retries are exhausted (`orchestrator_agent.ts:455â€“490`).
5. Forced `tool_choice` retry + failure gates added to intake, planning, venue, vendor, service, availability, budget, communication.
6. Role-based routing is now actually passed by intake/planning/search/availability/budget/communication agents.
7. Gemini fallback on 429/5xx exists in `provider.ts:57â€“147`.
8. Booking non-ISO date crash fixed with `computeSafeEndTimeIso` (`booking_agent.ts:23â€“49`).
9. Engineering 3D scene dimension mismatch fixed (`lengthM`/`widthM` used now, `engineering_verification_agent.ts:1525â€“1526, 1619â€“1620`); `SpatialConstraintSolver` wired (`L1303â€“1381`); indoor custom-space skips wind audit (`L1529â€“1531, 1572â€“1577`).
10. Flutter workspace and event detail now show real artifacts, real floorplan (no more hard-coded `mockLayout`), working PDF/Draw.io/DXF/download service calls.
11. Omnichannel link/message endpoints now require internal secret or Firebase auth (`omnichannel_routes.ts:15â€“26, 69, 163`), which the Blueprint previously flagged as unauthenticated.

---

## 5. Open problems and risks (from current code)

### 5.1 High severity

**H1. Requirements change after engineering may deadlock at approval.**
- When reassessment invalidates budget/planning/search/availability, `orchestrator_agent.ts:290â€“316` clears budget/engineering/technical_review from `completedTasks` and marks downstream artifacts stale (`metadata.stale = true`, status `requires_review`).
- It does **not** clear `logistics_agent` from `completedTasks`. Since `logistics_agent` is still "completed", orchestrator will not re-run it (`L508â€“511`).
- New budget run emits the same BOM artifact ID (`bom-{workflowId}-v1`); `artifactsReducer` merges by ID and keeps the old `metadata.stale: true` flag (`state.ts:239â€“261`).
- `approval_agent` runs `EventCuratorOversightService.evaluateConsistency`. It treats `bomArtifact.metadata.stale === true` as a critical `PROCUREMENT_RFQ_STALE` blocker (`event_curator_oversight_service.ts:314â€“329`) and a stale/review-needed schedule as `LOGISTICS_SCHEDULE_STALE` (`L220â€“229`).
- Oversight returns `canPresentApproval: false` (`L389â€“391`); `approval_agent` returns early (`L32â€“50`) without completing anything; graph edge loops back to orchestrator, which routes to `approval_agent` again. Likely recursion-limit loop.
- Confidence: high from code reading; not runtime-tested.

**H2. Stale technical holds can never be cleared if the fix removes the problem.**
- `technicalReviewsReducer` only merges/overwrites by `holdId`; it has no reset/removal path (`state.ts:291â€“318`).
- Reassessment marks old holds `stale` (`orchestrator_agent.ts:309â€“312`). If engineering re-runs and no longer requires that hold, `EngineeringHoldService.evaluateHoldsFromArtifacts` simply returns no hold for that category (`engineering_hold_service.ts:132â€“416`); the old stale hold stays in state.
- Orchestrator treats `stale` holds as active holds (`orchestrator_agent.ts:448â€“449`), so it will route to `technical_review_agent` and interrupt for a problem that no longer exists, showing the old findings.

**H3. Budget agent fabricates engineering specs that engineering verification then screens.**
- `enrichTechnicalSpecs` (`budget_agent.ts:61â€“111`, called at `L234`) injects `electricalSpec` and `riggingSpec` based on keywords if the LLM did not supply them.
- Examples of arbitrary constants: any LED/video wall gets 415 V 3-phase and `max(4, min(24, qty*3.5)) kW`; audio gets `max(1500, qty*1800) W`; rigging gets `massPerMeterKg` 30 or 45 over `1 m â†’ 9 m`.
- No provenance field marks these as assumed. Engineering verification screens them as if they were real equipment data, which contradicts the header promise "Does NOT invent equipment ratings" (`engineering_verification_agent.ts:11â€“12`).
- Also `lineItems`/`totalEstimatedCost` and selected IDs are not validated deterministically against tools/catalog.

**H4. Booking agent can report success while doing nothing.**
- If the LLM exits without calling `submit_booking_results`, the code builds an empty fallback result (`booking_agent.ts:162â€“171`) and still returns `completedTasks: ["booking_agent"]`, success log, and `workflowStatus: "active"` (`L178â€“188`). The workflow then proceeds to communication and completes with no booking/enquiry created.
- No forced `tool_choice` retry for booking (every other LLM agent has one).
- `createBookingTool` sets `status: "confirmed"`, `paymentStatus: "unpaid"` immediately (`tools/bookings.ts:118â€“119`); the agentic flow has no connection to Razorpay/25-50-25 escrow at that point.

### 5.2 Medium severity

**M1. City filtering is not implemented in search tools.**
- `searchVenuesTool` (`tools/venues.ts:10â€“14`): `city` is accepted but the city filter is commented out; it also applies `.limit(20)` before capacity filtering and returns `locationId` but not city name.
- `searchVendorsByServiceTool` (`tools/vendors.ts:24â€“33`): city filter commented out; `.limit(15)` before any filtering.
- Prompts for venue/vendor agents instruct "match city", so the LLM has to guess by `locationId` or ignore city. This undermines location-based planning quality.

**M2. Every new chat enables all heavy optional artifacts by default.**
- `agent_routes.ts:530â€“542`: new conversations always set `includeSpatialCadLayout`, `exportDxf`, `includeSpecialistArtifacts`, `includeMultiDisciplinePhysics`, `includeConceptVisual`, `include3dScene` to `true`.
- Consequences: extra image-generation calls on every plan, heavy CAD/3D work, and outputs based on placeholder defaults (see M3). These should be opt-in or requested by user.

**M3. Multi-physics / wind / acoustic audit uses placeholder sample inputs.**
- `engineering_verification_agent.ts:1523â€“1614`: `totalAppliedPayloadKg: 1800`, `referenceSplAt1Meter_dBA: 130`, `targetFohSpl_dBA: 88`, `forecastWindSpeedKmph: 35`, fixed totem `1.2 m Ã— 1.2 m`, 140 kg self weight, 120 kg payload, 350 kg ballast, fixed stall dimensions.
- These are not read from the BOM or venue. Yet the artifact can be marked `validated` and carries a "Safety Score: X/100" summary (`L1600`).
- `deriveSeatingAndStageSpecs` (`L164â€“218`) also guesses stage size from room dimensions and event type keywords, then that guess feeds egress/layout. Reasonable as preliminary, but should carry clear "assumed" provenance.

**M4. Orchestrator reassessment silently does nothing if LLM skips the tool.**
- Loop tries at most 3 times (`orchestrator_agent.ts:212â€“226`). If no `submit_reassessment_results` call is found, no error is logged or returned, `userMessage` is cleared (`L340`), and the workflow continues as if nothing changed. A user's change request can be dropped without feedback.

**M5. Unvalidated LLM submitted IDs / amounts.**
- Agents call `submit_*` tools and use `tc.args` directly without running the Zod schema or checking IDs against the tool results. Examples: venue/vendor candidate IDs, `resolvedServiceIds`, `selectedVenueId`, `selectedVendorIds`, `pricingResults`, line-item costs. A hallucinated ID would only fail later (or silently produce wrong budget).

**M6. `availability_agent` adds LLM risk where plain code is safer.**
- It is an LLM loop instructed to call `check_venue_availability` for each candidate and then submit. Nothing verifies all candidates were actually checked or that answers match tool output. A deterministic loop would be cheaper and audit-proof (like logistics agent).

**M7. Retry budget is cumulative and never resets.**
- `retryCount` increments on every agent error (`event_intake_agent.ts:374`, `venue_agent.ts:199`, etc.) and is never reset after a successful retry. Orchestrator halts when `retryCount >= 3` (`orchestrator_agent.ts:351â€“353`). Three transient failures spread over a long workflow can stop it even when every retry succeeded.

**M8. Approval by channel text is loose.**
- `channel_conversation_service.ts:291` treats any message containing `confirm` (or `yes`/`approve`) as approval while the graph is waiting at approval. An accidental chat message could approve a plan. A strict one-click signed link or exact command with confirmation step is safer.

**M9. MCP edge cases.**
- `prepare_booking_checkout` (`mcp_tool_registry.ts:864â€“882`): if the requested `eventId` does not exist in Firestore or memory, the ownership check is skipped entirely and a draft booking is created for that arbitrary ID.
- `mcp_routes.ts:41â€“54` accepts API key/token via query string (`apiKey`, `token`), which can leak into logs.
- `plan_event_with_agent` creates a background workflow with API-key auth, but its returned summary text just reads the last AI message from conversation history (may be an intake question rather than a final summary).

### 5.3 Low / hygiene

- **L1. Dead code:** `graph/routing.ts` (only used by a test), `buildStateSummary` in `orchestrator_agent.ts:107â€“159`, legacy `agents/event_intake/agent.ts` and `agents/event_planning/agent.ts`, duplicate unused `llm` binding in `booking_agent.ts:75`.
- **L2. In-place state mutation** inside orchestrator (`state.stateVersion = ...`, `state.artifacts = ...`, `state.completedTasks = ...`, etc., around lines 257, 307â€“327, 432â€“443), plus `eventology_backend/src/api/agent_routes.ts` returns public state with a large artifact list; fine today but brittle with LangGraph version updates.
- **L3. Hard-coded logistics assumptions** (`logistics_agent.ts:115â€“129`): always keynote and live music, 18:00 doors, 19:00 start, default curfew 22:00; summary line hard-codes "prior to 22:00 IST" even when `curfewTime` metadata differs.
- **L4. Test-only auth bypass** in `mcp_routes.ts:104â€“120` accepts unsigned JWT payload when `NODE_ENV === "test"`; safe if production env is correct, risky if misconfigured.
- **L5. Docs note a known failing test** (`artifact_flow.test.ts` test #4: procurement stale vs approval gate) â€” I did not run tests per instruction, but that suggests exactly the stale-BOM interaction described in H1 was already noticed.

---

## 6. Data honesty: where do "engineering numbers" come from?

This is the most important thing to know before trusting output.

| Output | Source of input | Honest? |
| :--- | :--- | :--- |
| Electrical load, breaker utilization, voltage drop | BOM `electricalSpec` (from LLM budget agent or keyword heuristics in `enrichTechnicalSpecs`), venue electrical profile from Firestore or override | **Mixed.** Math is exact, but inputs may be guessed. Should be labeled `assumed` when not from vendor/venue nameplate data. |
| Static truss & bridle | BOM `riggingSpec` (same issue), venue rigging profile | **Mixed** for same reason. |
| Life-safety egress (NBC 2016) | Venue spatial profile or `customSpace` ftâ†’m, guest count, seating derived from event type | Good, explicit provenance and disclaimers. |
| Multi-discipline physics / acoustic / wind audit | Hard-coded placeholder sample loads, SPL, wind speed, totem geometry | **Not event-specific.** Treat as illustrative / sample output, not a real audit. |
| 3D scene & floorplan | Venue spatial specs or custom space; stage size guessed from room size | Preliminary geometry, marked requires_review. |
| Concept visual | One image per plan, category guessed from event type, generated by OpenRouter/Imagen or offline placeholder | Illustrative only; enabled for every new chat. |
| Budget total & BOM | LLM calls pricing tools then writes numbers | No deterministic sum/ID check; treat as estimate. |

The code has strong disclaimers in markdown artifacts (calls itself preliminary screening only, no PE certification). The report should keep that framing, and the fixes below should close the gaps between disclaimers and actual inputs.

---

## 7. Documentation vs code mismatches

| Doc claim | Reality in code (22 Dec 2026) |
| :--- | :--- |
| `EVENTOLOGY_MASTER_SYSTEM_DOCUMENTATION.md` Â§6 describes 5 agents: SupervisorAgent, PlannerAgent, VendorMatcherAgent, BudgetOptimizerAgent, EscrowAgent, with a simple mermaid chart | Those classes do not exist. Real system is the 14-node LangGraph described in `SYSTEM_BLUEPRINT.md` Â§3. Master Â§6 is outdated. |
| Master Â§12 says "Removed exposed '14-Agent LangGraph'... UI jargon across `eventology_app/lib`" | Still visible: `agent_pipeline_tracker.dart:77` ("14-AGENT ORCHESTRATION"), `:294` ("/ 14 agents ready"), `floating_ai_concierge.dart:179` ("14-Agent Workspace"), `agent_chat_panel.dart:135` ("Our 14-agent planner..."). |
| `SYSTEM_BLUEPRINT.md` Â§7.3 #9 says `EventDetailScreen` renders static `mockLayout` and fake SnackBar buttons | Current code resolves real artifacts (`event_detail_screen.dart:777â€“905`) and calls real `ArtifactActionService` endpoints. Gap list is stale. |
| `SYSTEM_BLUEPRINT.md` Â§7.1 #1 says omnichannel link/message endpoints are unauthenticated | Current code guards with `verifyInternalOrFirebaseAuth` (`omnichannel_routes.ts:15â€“26, 69, 163`). Fixed. |
| `architecture_specifications/eventology_agent_contracts.md` describes a different set of specialist agents (Event Curator, AV Engineering, Rigging Engineering, Safety Inspector, etc.) with detailed Zod contracts | Status is `PROPOSED`. These are design targets, not what the LangGraph implements today. |
| `SYSTEM_BLUEPRINT.md` Â§3 agent catalog & routing topology | Mostly accurate and matches current code. Best reference for how agents work. |
| `architecture_specifications/eventology_self_improvement_design.md` (Components Aâ€“F) | Some parts exist under `eventology_backend/src/services/training/` (`evaluation_harness_service.ts`, `improvement_analyzer_service.ts`, `training_routes.ts`), so this is partially built. |

Also worth noting: `design_audit/` files still show line numbers from before the 17 Dec P0â€“P3 merge, so they are useful history but not current line references.

---

## 8. Suggested priorities

### P0 â€” fix before trusting the workflow with real events
1. **Fix reassessment invalidation so the workflow can finish after a change.** Clear `logistics_agent` (and any stale BOM `metadata.stale` flag) when re-running budget/logistics, or reset artifact metadata on regeneration. Add a guard in orchestrator for repeated `approval_agent` blocks returning `canPresentApproval: false` (e.g., route to logistics or stop with a clear error instead of looping).
2. **Allow technical review holds to be replaced/cleared** via a reset sentinel or explicit "active holds" list derived fresh from the latest engineering evaluation, so fixed issues do not keep stale holds.
3. **Add a deterministic verification step to `booking_agent`**: after the LLM loop, check that an event exists and every approved vendor/venue has a booking/allocation; if not, return `failedTasks` instead of empty success. Add forced `tool_choice` retry like the other agents. Decide and enforce the payment/escrow status before calling a booking "confirmed".
4. **Stop inventing engineering specs.** Either remove `enrichTechnicalSpecs` guesses or tag them `provenance: "assumed"` and make `engineering_verification_agent` treat assumed specs as "insufficient nameplate data" (hold/omits) rather than passing screening. Add deterministic checks that selected venue/vendor IDs are subsets of available lists and line items sum to the total.
5. **Turn off the heavyweight optional artifacts by default** in `prepareChatExecution` (`agent_routes.ts:536â€“541`). Make them opt-in per request. Replace placeholder inputs in the multi-physics block with values derived from BOM/venue, or rename/label them explicitly as sample/illustrative.

### P1 â€” quality and honesty
6. **Implement city filtering** in `search_venues` and `search_vendors_by_service` (store city on venue/vendor docs or join `locations`), fix `limit` before filtering, and return city in tool output.
7. **Validate every `submit_*` tool payload** against its Zod schema and against fetched IDs before writing to state.
8. **Make `availability_agent` deterministic** (loop all candidates through the tools in code, output live results; keep LLM only for optional narration).
9. **Require or surface reassessment result** from the orchestrator LLM; log when no tool call is produced instead of silently ignoring the message.
10. **Reset `retryCount` after a successful retry** and consider a per-task rather than global retry counter.
11. **Use a stricter approval flow for omnichannel**: exact keyword command or a signed approval link, not "contains confirm".

### P2 â€” cleanup and docs
12. Remove/archive dead code: `graph/routing.ts`, legacy `agents/event_intake/agent.ts`, `agents/event_planning/agent.ts`, unused `buildStateSummary`, duplicate LLM binding in booking agent.
13. Update `EVENTOLOGY_MASTER_SYSTEM_DOCUMENTATION.md` Â§6 to match the 14-node graph; refresh `SYSTEM_BLUEPRINT.md` Â§7 gap list; mark proposed contracts clearly as roadmap.
14. Remove internal "14-agent" wording from customer-facing Flutter widgets.
15. Address the test note in the master doc (`artifact_flow.test.ts` test #4) once running tests again is allowed.
16. Fix MCP ownership check when event is missing and stop accepting query-string API keys.

---

## 9. Files & docs I read

**Docs**
- `README.md`
- `SYSTEM_BLUEPRINT.md` (Â§1â€“7)
- `EVENTOLOGY_MASTER_SYSTEM_DOCUMENTATION.md` (Â§6, Â§10â€“12)
- `architecture_specifications/eventology_agent_contracts.md` (overview + Orchestrator/Curator sections)
- `architecture_specifications/eventology_self_improvement_design.md` (headings)
- `architecture_specifications/eventology_architecture_proposal.md` (headings)
- `architecture_specifications/database_and_payments_handover.md` (headings + agent collections)
- `design_audit/AGENTIC_WORKFLOW_AUDIT.md`
- `design_audit/_part_graph_audit.md`
- `design_audit/AI_COMPONENTS_AUDIT.md` (matches)
- `skills/eventology-planner/SKILL.md` + `configs/opencode.json`
- `packages/eventology-mcp/README.md` / `package.json` / `src/index.ts`

**Backend code**
- `src/graph/state.ts`, `src/graph/index.ts`, `src/graph/routing.ts`
- `src/llm/provider.ts`
- All 14 active agents in `src/agents/` (plus 2 legacy modules)
- `src/api/agent_routes.ts`, `src/api/mcp_routes.ts`, `src/api/omnichannel_routes.ts` (checked auth)
- `src/services/firestore_checkpointer.ts`
- `src/services/engineering_hold_service.ts` (key parts)
- `src/services/event_curator_oversight_service.ts` (full flow)
- `src/services/mcp_tool_registry.ts` (catalog, discovery, engineering, planning, checkout)
- `src/services/whatsapp_agent_bridge.ts`, `src/services/channel_conversation_service.ts` (portions)
- `src/services/visual/image_generation_service.ts` (prompt/provider part)
- All tool files in `src/tools/`: `venues.ts`, `vendors.ts`, `services.ts`, `availability.ts`, `bookings.ts`, `firestore.ts`, `tool_executor.ts`
- Test names & structure in `src/tests/agents_upgrades.test.ts`, `p0_orchestration_fixes.test.ts`, `orchestrator_invalidation.test.ts`, `engineering_verification_agent.test.ts`

**Flutter code**
- `lib/features/user/ai/screens/ai_workspace_screen.dart` (artifact cards, previews)
- `lib/features/user/ai/services/agent_api_service.dart`
- `lib/features/user/ai/widgets/agent_pipeline_tracker.dart`, `floating_ai_concierge.dart`, `agent_chat_panel.dart` (labels)
- `lib/features/user/events/screens/event_detail_screen.dart` (floorplan resolution)
- `lib/services/artifact_action_service.dart`

**Git context**
- `git log` up to commit `53a44a2` (22 Dec 2026), clean working tree at review time.

---

*Prepared by reading the code and docs only. No tests or builds were run, and no code was changed. If you want, the next step can be fixing P0 items one by one with tests after you approve running them.*

---

## 10. Fix status after Wave 1 + P1 (22 Dec 2026)

Branch `fix/agents-p0` ï¿½ P0 and most P1 items are implemented with tests (targeted suites green, `tsc --noEmit` clean). Full test suite not yet run.

| Finding | Status | Notes |
| :--- | :---: | :--- |
| H1 reassessment invalidation deadlock | Fixed | Cascades planning ? specialist ? availability ? budget ? logistics/approval; clears selected IDs/recommendations, stale artifact flags reset when artifact regenerated; approval loop guard at 2 blocks ? error instead of looping. |
| H2 stale technical holds never cleared | Fixed | `technicalReviews` now replaces from fresh verification via `replaceTechnicalReviewsReducer`; old holds drop when no longer required. |
| H3 budget fabricates engineering specs | Fixed | Removed `enrichTechnicalSpecs`; deterministic validation of selected venue/vendor against available lists, non-negative line-item costs, total recomputed from line items, parsed budget threshold (`parseBudgetInr`). |
| H4 booking reports success doing nothing | Fixed | Forced tool retry; empty/invalid output ? `failedTasks`; tracks actual tool-created IDs (never trusts LLM IDs); verifies expected vendor bookings/enquiries/allocations when approval exists; booking status now `pending_payment` (Razorpay capture promotes to `confirmed`). |
| H5 (part of A5) default flags | Fixed | Heavy optional artifacts off by default; explicit `artifactOptions` per request; multi-physics artifact labelled illustrative/sample and always `requires_review`. |
| M1 city filtering missing | Fixed | Venue/vendor tools resolve location city via `locations`, filter by city, return `city`, larger limits; tests added. |
| M2. All heavy flags on by default | Fixed | See H5. |
| M3. Placeholder multi-physics inputs | Mitigated | Payload derived from BOM rigging specs where possible; fixed scenario assumptions listed; artifact always marked sample/illustrative, not validated; no longer reads as event safety score. |
| M4. Reassessment silently ignored | Fixed | Forced tool call retry; if still unresolved, logs error and tells user to rephrase the change. |
| M5. Unvalidated LLM submit args | Fixed | Zod `safeParse` gates on intake, planning, venue, vendor, service, budget, booking, communication outputs; venue/vendor/service also filter IDs to IDs actually returned by tools. |
| M6. Availability LLM risk | Fixed | Deterministic loop over all venue/vendor candidates; no LLM call; missing date fails clearly. |
| M7. Retry count never resets | Fixed | Orchestrator resets retry counter after successful active route. |
| M8. Loose channel approvals | Fixed | Exact approve/reject keywords only; other messages get a prompt, not a rejection. |
| M9. MCP edge cases | Fixed | Query-string keys rejected; checkout requires existing owned event; planner summary fallback text. |
| L1 dead code | Fixed | Removed `graph/routing.ts` (trimmed test import/section), legacy `agents/event_intake/agent.ts` + `agents/event_planning/agent.ts`, unused `buildStateSummary`. |
| L2 in-place state mutation | Open (low) | Works on the pinned LangGraph version; not refactored to avoid churn. |
| L3 hard-coded logistics assumptions | Partially fixed | `state.metadata` can override load-in, doors, start, keynote and live-music flags; curfew summary prints the actual curfew time. |
| L4 MCP test auth bypass | Fixed | Test-only unsigned JWT path now also requires `ALLOW_INSECURE_TEST_AUTH=true`. |
| L5 docs / failing test note | Fixed | Master sections 3, 6, 11 and Blueprint gaps updated; targeted backend Jest suites pass. |

**Still open after agent tracks:** P2 cleanup + docs reconciliation (Track E), full regression run, and all UI work (see `design_audit/FULL_UI_UX_AUDIT_2026-12-22.md`).
---

## 11. UI/UX Redesign + P2 Cleanup Status (23 Dec 2026)

**Backend cleanup done**
- `mcp_routes.ts`: test-only auth bypass gated behind `ALLOW_INSECURE_TEST_AUTH=true` in addition to `NODE_ENV=test`.
- `logistics_agent.ts`: load-in/doors/start times and keynote/live-music booleans can be overridden via `state.metadata`; summary curfew text uses the actual `curfewTime`.
- `public_routes.ts`: removed fabricated defaults (`capacityPax` 300, vendor `rating` 4.90 now `null` when missing).
- Removed dead `graph/routing.ts`, legacy `agents/event_intake/` + `agents/event_planning/`, and unused `buildStateSummary`.
- Verified: `npx tsc --noEmit` passes; targeted Jest suites `architecture`, `wave1_agent_fixes`, `wave2_agent_p1_fixes`, `mcp_server` = 28/28 pass.

**Flutter app redesign (stacked local branches, nothing pushed/merged)**
- `ui/p0-quick-wins` -> `ui/home-redesign` -> `ui/planner-redesign` -> `ui/event-detail-redesign` -> `ui/ai-workspace-redesign` -> `ui/admin-redesign` -> `ui/remaining-app-screens`.
- Customer UI no longer exposes MCP keys, Client Mode or Dev tools; `/connectors` redirects to `/link-whatsapp`.
- Admin console has desktop side rail, responsive overview metrics with honest error state, shared filter bar, confirm dialogs for destructive actions and tokenized colours.
- `flutter analyze` on every changed file reports no errors or warnings.

**Website redesign (`D:\Projects\Eventology-Website`, branch `ui/website-redesign`)**
- Home, browse, detail, pricing/packages, contact, FAQ, support and legal pages rewritten; live catalog API only; honest empty/error states; unverifiable claims/counts and fake testimonials/case studies removed.
- `npm run build` passes (30 routes).
- `eventology_web` retired by redirecting its root to `https://eventology-website.vercel.app/releases`; plugin/skill copy preserved under the main website `public/skills/`.

**Still open / limitations**
- `flutter test` could not complete on this machine (Dart VM out of memory / server restarts). Updated `vendor_rfq_inbox_test.dart` expectations for the renamed UI must be run on a bigger machine.
- L2 in-place state mutation left as-is; live run-of-show mock fallback and unused live ops labels not yet removed.
- Some admin tabs and vendor screens keep their existing tested wording/UI; only tokens, error states and high-risk flows were changed.
- `eventology_web` has no metadata unit tests; its Next build passes after the redirect change.

---

## 12. Agent Quality Upgrade — 23 Dec 2026

**Goal:** test every agent edge and make the whole agent chain more reliable (no silent success, no invented data, deterministic repairs).

**Shared helpers (`src/utils/agent_helpers.ts`)**
- Robust INR parser (`lakhs/lacs/k/thousand/crores/cr/million`, currency symbols, commas).
- Date parser/normalizer (ISO, DD/MM/YYYY, month names), reject invalid calendar dates.
- Budget-with-context extractor (does not mistake dates or guest counts for budgets).
- Clock-time parser/normalizer, score clamp, dedupe helpers, false-positive city detector.

**Agent upgrades**
- **Orchestrator:** reassessment payloads now pass Zod validation; invalid payloads feed an error back to the LLM and retry; unresolved changes give the user a clear rephrase message. Guest count bounds enforced.
- **Event intake:** recovers date/guest/budget/city/custom-space from free text safely; ignores absurd guest counts; rejects "in December" as a city; normalizes dates; required-field completeness guard prevents false "complete" claims and asks a targeted follow-up.
- **Event planning:** trims/dedupes services, venue characteristics, dependencies; repairs blank titles/summaries and invalid budgets using the user's budget string; custom-space venue fallback.
- **Venue/vendor/service agents:** capture authoritative tool records (even when search returns no results), enrich fields from tool data instead of LLM text, reject hallucinated IDs on no-result or partial-result searches, dedupe/sort/cap (venue max 5; vendor top 3 per category), recompute coverage from real candidates, and filter packages/services against catalog data.
- **Availability:** validates and normalizes event dates (fails clearly on natural/invalid dates), dedupes candidate IDs before checks, deterministic loop unchanged.
- **Budget:** validates recommendation IDs/costs against available entities, rejects zero/negative quantities and blank line items, recomputes totals from sanitized items, strips electrical/rigging specs unless pricing tools actually returned them, records parsed budget limit and spec provenance in BOM metadata.
- **Booking:** guards every write tool against wrong customer/event/unapproved vendor or venue/bad dates; skips duplicate enquiries/bookings/allocations instead of double-writing; never accepts LLM-claimed IDs that tools did not create; verifies each approved vendor has enquiry + booking + allocation and the approved venue is covered.
- **Communication:** tracks actual `create_notification` results; verifies every intended recipient was notified and rejects fabricated notification IDs; failure now keeps `currentStage: "communication"` instead of reporting completed.
- **Logistics:** validates/normalizes clock override inputs, lists corrections in assumptions, adds `curfewCompliant`, `conflictCount`, `scheduleInputCorrections` to artifact metadata.
- **Engineering verification:** multi-physics/acoustic/wind audit can take event-specific inputs from `metadata.multiPhysicsScenario`; illustrative placeholders only used when data is missing and labelled clearly.
- **Technical review:** accepts only `approved` / `rejected` decisions; trims comments.
- **Approval:** trims/sanitizes user decision notes.
- **Reducer fix:** `artifactsReducer` preserves explicit `stale: false` from freshly generated artifacts while still clearing omitted stale flags.

**Verification (23 Dec 2026)**
- New suite `agent_quality_upgrade.test.ts` — 22 tests covering helpers and all upgraded agents.
- Agent/system suites: 18 suites / 199 tests pass (agents_upgrades, wave1, wave2, orchestrator_invalidation, p0_orchestration_fixes, planner_workspace_streaming, artifact_flow, customer_journey_e2e, engineering_verification_agent, engineering_verification_bridle_voltage_integration, engineering_safety_hold, logistics_scheduling, event_curator_oversight, provider_fallback, agent_quality_upgrade, pilot_venue_profiles, venue_technical_ingestion, life_safety_egress).
- Related workflow suites: 8 suites / 156 tests pass (fulfillment, quotation, vendor RFQ, settlement, booking payment, payment escrow, security hardening, architecture).
- `npx tsc --noEmit` clean.
- Fixed pre-existing stale tests: `artifact_flow` approval fixture used `requires_review` BOM (rightly blocked by curator oversight), and `customer_journey_e2e` used legacy budget-extraction shape.
