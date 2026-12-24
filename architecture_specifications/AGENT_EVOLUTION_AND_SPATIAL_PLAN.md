# Eventology Agent Evolution Plan
## 2D Space Planning, 3D Visuals, Stage & Flow Design, and a Self-Improving Agent System

**Date:** 23 Dec 2026  
**Status:** Proposed plan (not yet built)  
**Scope:** Backend agent system (`eventology_backend`), Flutter web studio (`eventology_app`), catalog/data layer, and learning/evaluation pipeline.

---

## 1. Target Outcome

Make Eventology able to take a client brief in plain language and produce a complete, co-ordinated event plan:

- Event brief and assumptions
- 2D floorplan / space layout (zones, seating, stage, FOH, aisles, exits, accessibility)
- Stage plot and stage flow (positions, set pieces, AV, lighting, entrances, load-in path)
- 3D visual scene generated from the exact same layout
- Equipment Bill of Materials (BOM) and budget
- Vendor / RFQ packages
- Run-of-Show (ROS) and logistics schedule
- Safety / egress / load checks with clear pass-review-fail states
- One downloadable plan pack (PDF / SVG / DXF) and an interactive web view

The system should improve over time using approved feedback, evaluation results and human edits — safely, without silently training on private data or unverified claims.

---

## 2. Core Design Principle

**The AI decides intent and constraints. A deterministic engine decides geometry and math.**

| Job | Owner |
| :--- | :--- |
| Understand the brief, theme, priorities, trade-offs | AI agents (LLM) |
| Place objects, measure clearances, check egress, calculate loads | Deterministic TypeScript engines |
| Render 2D drawings / 3D scenes / PDF / DXF | Deterministic serializers and viewers |
| Approve safety, money and final booking | Human + existing approval / technical-review gates |
| Improve prompts, routing, retrieval and models | Evaluation + learning loop |

Never ask the LLM to invent raw coordinates, weights or safety clearances. It proposes a layout strategy; the solver verifies and positions it.

**Single source of truth:** one `EventDesignState` feeds the 2D plan, stage plot, 3D scene, BOM, run-of-show and safety report. If one changes, all downstream artifacts are marked stale and regenerated.

---

## 3. What We Already Have (reuse, do not rebuild)

- 14-agent LangGraph workflow with checkpointed state and human approval interrupts
- Deterministic engineering: electrical, rigging, life-safety egress, wind, acoustics, DMX, RF, accessibility
- Spatial services: `SpatialLayoutGenerator`, `SpatialConstraintSolver`, `Spatial3DGenerator`, SVG / DXF / Draw.io serializers
- Logistics: CPM scheduler, dock/elevator planning, Run-of-Show generator, stage cue engine
- Budget / BOM artifacts, vendor RFQ, settlements and approval gates
- Training/evaluation foundations under `src/services/training/` (evaluation harness, improvement analyzer, knowledge retrieval, SFT/DPO exporters)
- Flutter technical floorplan viewer and artifact workspace

The plan upgrades these into one connected **design system** instead of separate reports.

---

## 4. New / Upgraded Agent Lineup

| Agent | Role | Main improvement |
| :--- | :--- | :--- |
| Orchestrator | Plan routing, change requests, invalidation | Route to design agents; track layout versions; resumable revisions |
| Intake & Brief | Turn conversation / planner answers into a structured brief | Completeness guard, unit normalisation, venue-vs-custom space |
| Design Director (new) | Theme, mood, priorities, experience journey | Produces design principles, not coordinates |
| Space Planner (new) | 2D space programme + layout strategy | Works with deterministic solver to place zones/objects |
| Stage & Production Designer (new) | Stage plot, set pieces, AV/lighting positions, stage flow | Shared stage schema with 2D/3D and BOM |
| Guest Flow & Safety (upgrade) | Aisles, exits, occupancy, accessibility, crowd flow | Validates the actual layout, not just assumptions |
| 3D Scene Builder (new) | Turn 2D layout + heights/volumes into 3D scene | Deterministic extrusion, camera views, GLB/JSON export |
| Budget & Procurement (upgrade) | Price the actual BOM items and layout | Real vendor rate cards, trade-off options, alternatives |
| Logistics & Run-of-Show (upgrade) | Tie every cue to stage zones and equipment | Layout-driven load-in path, set changes and cue timings |
| Critic / Reviewer (new) | Challenge completeness, conflicts, realism before the customer sees it | Rubric-based review + deterministic checks |
| Evaluator / Learning (new) | Score runs, cluster failures, maintain golden tests | Feedback, prompt/model comparison, safe training exports |

---

## 5. Canonical Data Model: `EventDesignState`

Add a versioned design document alongside existing workflow state.

### 5.1 Core geometry
- Units: metres internally, feet shown to Indian users where useful
- Grid + origin + scale
- Venue shell: rectangle or polygon, columns, walls, permanent stage, doors/exits, ceiling height
- Coordinate layers: `architecture`, `stage`, `seating`, `foh`, `circulation`, `decor`, `catering`, `rigging`, `power`, `accessibility`, `annotations`
- Each object:
  - `id`, `type`, `layer`
  - `x`, `y`, `rotation`, `width`, `depth`, `height`
  - `clearance` / keep-out zones
  - `source`: catalog / client / assumption / calculated
  - `constraints`: wall-adjacent, power distance, sightline, load limit, egress path

### 5.2 Stage plot model
- Stage area, thrust/runway, risers, steps, ramps
- Backdrop, LED wall, drapes, set pieces
- Musician / presenter / podium / DJ / performance positions
- Speaker hangs, subwoofers, monitor wedges, lighting truss and positions
- Wing space, quick-change area, green room, load-in path
- Cue zones linked to Run-of-Show cues

### 5.3 Revision metadata
- `designVersion`, `changeLog`, `parentVersion`
- Assumptions list and unresolved questions
- Stale flags on all downstream artifacts when geometry/requirements change

---

## 6. 2D Space Planning Pipeline

1. **Normalise the space**
   - Venue technical profile, or custom room dimensions from the client
   - If dimensions are missing: ask or mark as assumption; never invent a room
2. **Choose layout mode**
   - Banquet rounds, theatre, cabaret, cocktail standing, exhibition, stage performance, classroom
   - Template chosen from event type, guest count, stage needs and venue type
3. **Programme the space**
   - Area budget: stage, seating, FOH (front of house), aisles, catering, bar, decor, photo, green room, storage
   - Seats / standing capacity, table count, stage size, exit width requirements
4. **Solve placement deterministically**
   - Place stage, seating blocks, aisles, exits, FOH desk, bars, buffet, photo areas
   - Enforce aisle widths, door clearance, stage sightlines, rigging zones, power runs and accessibility
   - Return conflicts: "Capacity 320 exceeds safe seated limit 280", "Exit 2 blocked"
5. **AI design pass**
   - Theme, visual focus, décor accents, entry experience, lighting mood
   - Proposes preferences/weights and constraint tweaks, then re-runs the solver
6. **Generate layers**
   - Main floorplan, stage plot, guest-flow arrows, rigging/lighting plot, power plan, accessibility plan
7. **Render and export**
   - Interactive Flutter canvas with zoom, layers, dimensions and callouts
   - SVG, PDF, DXF (reuse existing serializers)
   - Every object editable in later phases (drag, lock, rotate, resize) with solver re-validation

**Acceptance rule:** no overlapping objects, no blocked exits, all clearances measured, all positions have provenance.

---

## 7. 3D Space Planning

- Build 3D only from the solved 2D layout + equipment library heights and volumes
- Extrude walls, stage, risers, truss, screens, tables, chairs, drapes and major set pieces
- Pre-set cameras: top view, front stage, audience view, entrance view, wide overview
- Interactive orbit/pan/zoom in the web studio; optional walkthrough mode later
- Export: 3D scene JSON and GLB; keep initial load fast (lazy assets, level of detail)
- AI-generated images are used only for **mood boards / concept visuals**, clearly labelled as illustrative — never as geometry proof

---

## 8. Stage Planning and Flow

- Stage plot generated from same layout: stage zones (upstage, centre, downstage, wings), entries/exits, steps/ramp, accessibility route
- Production rigging and power checks attached to the stage objects
- Show flow linked to time:
  - Doors open → walk-in → welcome → keynotes / performances → dinner / awards → closing → load-out
  - Each segment has zones, cues, responsible crew position, duration and contingency
- Run-of-Show generated from the same cue segments; change to stage/guest count marks schedule stale
- Load-in/load-out path on the 2D layout connects to dock schedule and CPM tasks

---

## 9. Full Plan Generation (One Action, Multiple Outputs)

When the customer clicks **Generate full plan**, produce one versioned plan pack:

1. Event brief, goals, assumptions, open questions
2. 2D floorplan + zone list + dimensions
3. Stage plot + stage flow + cue zones
4. 3D interactive scene
5. Guest flow + accessibility notes
6. Equipment BOM and priced budget (with alternatives and over-budget warnings)
7. Vendor / RFQ package list
8. Logistics schedule + Run-of-Show
9. Safety / egress / power / rigging checks (preliminary, review-required)
10. Download pack (PDF / SVG / DXF) + shareable review page

**Critic gate before customer sees it:**
- Missing required info → ask
- Layout conflict → fix or explain
- Budget overrun → show amount and alternatives
- Safety hold → route to technical review; never hide behind booking approval

---

## 10. Self-Improving System (Safe Learning Loop)

Do this in stages — retrieval and evaluation first, fine-tuning later.

### Stage A — Observe
- Log every agent run: prompt version, model, tools, decisions, errors, latency, token cost
- Store generated artifact versions and which ones were accepted, edited or rejected

### Stage B — Evaluate
- Build a **golden set** of 30–50 realistic scenarios across event types, cities, budgets and venues
- Hard automated checks: schema valid, geometry valid, no collisions, egress ok, budget math matches, IDs exist in catalog
- Rubric scoring: realism, completeness, clarity, budget fit, creative quality, safety caution
- Use an LLM judge plus human spot checks; track scores per agent and per prompt version

### Stage C — Improve prompts and routing
- Every change is tested against the golden set; only ship if it improves or ties with lower cost
- Compare models per task (cheap fast model for extraction/classification, stronger model for concept and complex design)
- Cluster failures and improve the exact prompt/tool/rule that caused them

### Stage D — Retrieval memory
- Store approved plans, layouts, stage plots, venue quirks, vendor capabilities and design rules
- Retrieve similar past events by event type, city, guest count and venue shape
- Include "lessons learned" from rejected plans and disputes

### Stage E — Fine-tuning (only when data is ready)
- Export approved, de-identified trajectories using existing training exporters (SFT / DPO)
- Fine-tune only after 200–500 high-quality human-approved plans exist
- Keep base model as fallback; canary new models; automatic rollback if eval drops
- Never train on raw customer PII, payment data or unreviewed safety opinions

### Guardrails
- Prompt/model/policy versions are explicit and reversible
- Human approval remains mandatory for safety, money and final booking
- No self-modifying production code without tests and review
- Every generated number/spec states its source: catalog, client, calculation or assumption

---

## 11. Technical Workstreams

### Backend
- Extend `graph/state.ts` with `EventDesignState` and revision metadata
- Add design services: space programme, layout templates, stage plot builder, 3D scene builder, plan composer
- Add API endpoints:
  - `POST /api/design/generate`
  - `POST /api/design/:id/revision`
  - `GET /api/design/:id`
  - `POST /api/design/:id/export`
  - `POST /api/agent/evaluate` (internal/admin)
- Reuse existing spatial, engineering, logistics and artifact storage services
- Persist artifacts and versions with existing Firestore model

### Flutter web studio
- Upgrade floorplan viewer: layers, labels, dimensions, zoom, object details
- Add revision actions: regenerate, move/remove item, natural-language change
- Add stage-plot and 3D tabs inside the plan workspace
- Add "Generate full plan" action with progress and review gate
- Keep existing approval, technical review and checkout flows

### Data
- Equipment library: footprint, height, weight, power draw, rigging needs, price, vendor
- Layout templates and design rules per event type
- Venue technical profiles: dimensions, exits, columns, dock, power, rigging, curfew
- Vendor rate cards and real service coverage per city

### Evaluation / Learning
- Wire existing `training/` services to the golden set and feedback capture
- Add admin dashboard for evaluation scores, cost, latency and failure clusters

---

## 12. Phased Roadmap (12 Weeks)

### Phase 0 — Foundations (Weeks 1–2)
- Define `EventDesignState` and equipment/venue schemas
- Telemetry + evaluation harness baseline
- Seed 10 venue profiles and 1 equipment library slice
- Exit: design schema frozen, golden-set runner works, baseline scores recorded

### Phase 1 — 2D Space Plan MVP (Weeks 3–5)
- Space programme + layout templates + deterministic placement solver
- 2D floorplan viewer + SVG/PDF/DXF export
- Egress/capacity checks hooked to actual layout
- Exit: 3 event types generate valid, conflict-checked 2D layouts

### Phase 2 — Stage, Flow & Full Plan (Weeks 6–8)
- Stage plot + stage-flow builder
- Run-of-Show linked to stage cues and logistics
- Critic agent + full plan composer + PDF plan pack
- Exit: one click produces complete plan pack; golden-set score improves

### Phase 3 — 3D Scene (Weeks 9–11)
- 3D scene builder from solved layout + heights
- Web viewer with orbit/pan/zoom and preset cameras
- GLB / scene JSON export; performance tuning
- Exit: 3D opens in web studio in under ~5s on desktop with no mismatch to 2D

### Phase 4 — Learning Loop v1 (Week 12)
- Capture accept/edit/reject feedback and edit diffs
- Prompt/model A/B testing on golden set
- Approved-plan retrieval memory
- Exit: measurable improvement on golden set with no regression; decision on fine-tuning data readiness

### Phase 5 — Ongoing
- Expand layouts, event types, equipment, venue data
- Fine-tune small adapter models when enough approved data exists
- Add more design specialities (catering flow, exhibition booths, wedding mandap variants, sound/lighting plots)

---

## 13. KPIs / Acceptance Gates

- **First-pass valid output:** ≥ 95% schema-valid without retry
- **Geometry correctness:** 0 overlapping/out-of-bounds objects; 100% egress/capacity checks run
- **Document honesty:** every assumption explicitly tagged; no invented coordinates or ratings
- **Budget accuracy:** total equals line items; every cost linked to catalog or marked estimate
- **Speed:** 2D layout under ~15s p95; full plan pack under ~60s p95 (excluding image generation)
- **Web 3D:** initial load under ~5s desktop, smooth orbit, mobile fallback to 2D view
- **Quality:** golden-set average score improves each release; human accept rate tracked
- **Safety:** zero critical hold bypasses; every safety-sensitive output requires human review

---

## 14. Risks and How We Control Them

| Risk | Control |
| :--- | :--- |
| AI invents impossible layouts | Solver owns geometry; LLM only proposes intent |
| 2D/3D/BOM disagree | One shared design document/version; stale invalidation |
| Model still produces poor creative work | Golden-set evaluation + human feedback + retrieval/fine-tuning later |
| Cost/latency grow with agents | Cheap models for routine tasks; deterministic engines; caching and retrieval |
| Sparse venue/vendor data | Show "missing info" explicitly; ask for dimensions; no fake finishing |
| Unsafe safety claims | Keep preliminary-screening wording; licensed reviewer gates unchanged |
| Learning from bad data | Only approved, de-identified plans enter training; canary and rollback |

---

## 15. Decisions Needed Before Build Starts

1. First three event types to support (e.g., wedding, corporate conference, birthday/private party)?
2. Do we first build for **web studio only**, or also keep Android parity?
3. Who supplies venue technical data and equipment dimensions — catalog team, admin forms, or manual per-event input?
4. AI budget per plan and preferred model policy (OpenRouter primary + Gemini fallback)?
5. Is the 2D view **preview-only** first, or full drag/edit capability from day one?
6. Do we want 3D as interactive in-browser first, or exported file/GLB first?
7. Timeline target: 4-week fast MVP of 2D planning first, or full 12-week plan?

---

## 16. Immediate Next Step

Start **Phase 0**: freeze `EventDesignState`, build the golden-set evaluation runner, and seed the first venue + equipment fixtures. Phase 1 then delivers the first real 2D floorplan inside the existing studio.

---

## 17. Confirmed Decisions (23 Dec 2026)

- **First event types:** Wedding, Corporate Conference, Birthday / Private Party. Build the layout rules and templates as data so more event types can be added later without rewriting agents.
- **Platform order:** Flutter **web studio first**; Android comes after the web build is stable.
- **Equipment data:** managed from a new **Admin → Equipment & Kits Library** section; AI agents only use verified catalog items. Missing dimensions or specs are marked as assumptions, never guessed.
- **Layout editing:** **full drag-and-drop editing** in the web studio from the first 2D release, including snap-to-grid, rotate, resize, lock, undo/redo, collision warnings and version history.
- **Output image:** generate a **deterministic image/render from the actual saved layout** (clean 2D plan PNG/PDF and 3D snapshot) — not an AI-redrawn picture that can change the layout. AI mood/concept images stay optional and clearly labelled "concept only".
- **Schedule:** keep the full 12-week scope, but run workstreams in parallel and target the earliest working milestones (2D editable plan around week 2; full web pack around week 8; weeks 9–12 for hardening, learning loop and buffer).

---

## 18. Recommended Better Ways To Build These Parts

### 18.1 Equipment & Tools Library (better than plain manual entry)
Add **Admin → Equipment & Kits** with a structured, scalable workflow:

1. **Category templates with defaults** — Speaker, Subwoofer, Lighting Fixture, Truss, LED Panel, Stage Riser, Round Table, Chair, Sofa, Bar Counter, Buffet, Mandap/Stage Set, Power Distro, etc. Admin fills only key dimensions; footprint/clearance/height rules come from the category template.
2. **Three ways to add stock**
   - Quick add form (single item with live footprint preview).
   - **Bulk CSV import** with validation and duplicate detection (fastest way to load hundreds of items).
   - **Vendor gear list upload** — vendor submits their rate card; admin reviews and approves items into the verified library. This scales much better than admin typing every vendor's items.
   - Optional **AI spec-sheet reader**: upload a PDF/image spec sheet, AI extracts size/weight/power/price into a **draft** item; admin confirms before it becomes usable. Never auto-approve AI extraction.
3. **Kits / packages** — one kit like "Round table + 10 chairs" or "PA package" places as a unit in the layout and expands to items for the BOM.
4. **Fields that matter for 2D/3D/BOM**
   - Footprint (width × depth), height, optional clearance zone
   - Weight, power draw (W/kVA), voltage/phase, rigging points, indoor/outdoor use
   - CAD symbol/colour/layer for the 2D plan
   - Price/unit and vendor mapping
   - `verified` flag, source (admin / vendor / AI draft), version
5. **AI usage rule** — agents may only place verified items with at least width/depth/height. If a spec is missing, the plan asks for it or marks an assumption.

### 18.2 Better Plan Image / Render Approach
Use a **two-layer visual system**:

- **Exact plan visuals (always match the layout)**
  - Clean 2D plan image (PNG/PDF/SVG) with optional layers: dimensions, seating, stage, exits, legend.
  - 3D snapshot / turntable image rendered from the same 3D scene built from the 2D layout.
  - These are deterministic renders of the saved design; no AI redraw.
- **Optional concept visuals (for presentation only)**
  - AI mood/concept image of the theme/stage look, clearly labelled "Concept only — not the actual layout".
  - Never used for geometry, egress, rigging or measurements.

After any drag/edit:
1. Save a layout version.
2. Run collision/aisle/exit/capacity checks automatically.
3. Refresh 2D render + 3D scene; mark budget/BOM/safety as "needs review" if changes affect them.
4. One click exports the plan image / PDF / 3D snapshot.

### 18.3 Drag-and-Drop Editing That Stays Safe
- Canvas on Flutter Web with layers, zoom/pan, grid snapping, multi-select, rotate/resize handles, lock/unlock.
- Live validation while dragging: collisions red, blocked exits flagged, aisle width warnings, capacity counter, stage clearance warnings.
- Every drop creates an undo step; version history lets the user preview/restore old layouts.
- Objects remain linked to real equipment IDs, so the BOM and price update from the layout.
- Downstream "stale" badges: 3D, safety report, Run-of-Show and budget show when they need regeneration after edits.

### 18.4 Scaling Past the First Three Event Types
- Layout templates and rules are **configuration data** in Admin: venue layout mode, seating styles, required zones, aisle/Egress rules, stage conventions.
- Adding a new event type should mean adding templates/rules from Admin, not editing agent code.
- The same solver, viewer, 3D builder and safety engine work for every event type.

---

## 19. Accelerated Delivery Plan (Target ~8 Weeks + Buffer)

Parallel tracks: **A = agents/backend**, **B = web studio UI**, **C = data/admin**, **D = evaluation/quality**.

| Week | A — Backend / Agents | B — Web Studio | C — Data / Admin | D — Evaluation |
| :--- | :--- | :--- | :--- | :--- |
| **1** | Freeze `EventDesignState`; add design service skeleton + revision/stale logic | 2D canvas shell with layers, zoom and grid | Equipment & Kits admin v1 + CSV import; seed venue fixtures (3 event types) | Golden-set runner + baseline metrics; telemetry hooks |
| **2** | 2D space programme + deterministic solver for 3 event types; SVG/PDF/DXF output | **Editable 2D plan** with drag/drop, rotate, resize, undo/redo, collision warnings | Add 30–50 starter equipment items/kits; event layout templates | Start scoring 2D layouts on hard checks |
| **3–4** | Stage plot builder + show-flow cue zones linked to Run-of-Show and logistics; BOM/budget linked to layout | Stage plot tab + stage-flow view; auto-save versions | Vendor/open equipment intake + optional AI spec-sheet draft reader | Critic checks for layout/stage/budget/egress; fix failure clusters |
| **5–6** | 3D scene builder from solved layout + heights; GLB/JSON export; full plan composer | Interactive 3D viewer (orbit/pan/zoom, preset cameras, layer toggle); generate clean plan image/3D snapshot | More equipment specs and venue technical profiles | Golden-set scores for full plan pack |
| **7–8** | Critic/Reviewer gating, revision API, safe feedback capture; retrieval memory using approved plans | Full plan pack review screen, revision flow, export/download pack | Admin evaluation dashboard; trusted equipment provenance | A/B test prompts/models; publish evaluation report |
| **9–12** | Hardening, performance, edge cases, optional fine-tune prep, Android readiness tasks | Polish, accessibility, mobile-width layout, bug fixes | Data expansion and cleanup | Ongoing regression runs, canary experiments, user feedback review |

### Fastest path rule
- **Week 2 milestone is the first demo:** a working 2D floorplan that can be dragged/edited and downloaded as an image/PDF.
- Build all later layers on the same layout document, so 3D, budget and stage flow do not repeat layout work.
- Keep heavy optional AI visuals off by default; generate on click only.
- Reuse existing spatial/engineering/logistics services instead of new engines wherever possible.

### Definition of Done for the Fast Web Release
- 3 event types generate valid, editable 2D plans with real equipment from the Admin library.
- Drag/edit is saved in versions with collision/exit/aisle validation.
- One click exports clean 2D plan image/PDF and 3D snapshot from the same layout.
- Stage plot, Run-of-Show, BOM and safety checks stay linked to the layout version.
- Feedback and golden-set evaluation are running before Android work begins.

---

## 20. Build Status — Phase 0/1 First Slice (23 Dec 2026)

**Working now**
- **Admin Equipment & Kits Library**
  - Backend module + Firestore collection `equipment_items`; admin-only create/edit/delete/CSV import and template defaults.
  - Validation rejects missing names, negative/zero sizes, absurd >100m footprints, invalid weights/power/voltage/prices; vendors cannot self-verify.
  - CSV import checks each row independently and returns per-row errors; supports INR prices, tags, notes and category defaults.
- **Deterministic 2D Space Planner (Wedding, Corporate Conference, Birthday / Private Party)**
  - Generates stage, FOH desk, banquet tables or theatre chair rows, aisles, exits, seated capacity and BOM from room dimensions and guest count.
  - Uses verified venue spatial profiles (`technicalSpecifications.spatial`) when a `venueId` is supplied; missing dimensions fail with a clear error (`ROOM_DIMENSIONS_MISSING`).
  - Honestly reports `CAPACITY_SHORTFALL`, `EXIT_BLOCKED`, `EXIT_TOO_NARROW`, `INSUFFICIENT_EXITS`, `NO_EXITS`, `AISLE_BLOCKED`, `OBJECT_OVERLAP` and `OUT_OF_BOUNDS`; no silent "all good".
- **Equipment-grounded layout & BOM**
  - Only verified + active Admin items are used.
  - Table/chair/FOH dimensions and prices come from catalog records; missing prices are marked unpriced, never guessed.
  - Adding equipment via a revision uses server-side catalog dimensions and price; forged client prices are stripped.
- **Drag/edit revision solver**
  - Supports move, update (label, width, depth, height, rotation), lock/unlock, remove and add.
  - Each revision bumps version/revision, marks downstream artifacts stale and recomputes validation, seated capacity and BOM from placed objects.
  - Locked objects reject edits with HTTP 409; collisions/out-of-bounds can be saved only with explicit validation errors so the editor can show them.
- **Exact deterministic exports**
  - 2D plan SVG with layers, dimensions, exits, aisle hatching, BOM and disclaimer.
  - 3D scene JSON from solved layout heights + isometric 3D snapshot SVG from the same geometry.
  - No AI-redrawn plan images.
- **Flutter web studio**
  - New Admin → Catalog & KYC → **Equipment & Kits** tab: quick add/edit, verified/active controls, CSV paste import with per-row error report, delete with confirmation.
  - New **2D Space Planner** at `/design-studio` (linked from the web nav “Space Plan” and AI workspace): setup form, saved plans, drag-to-move canvas with 0.25m snap, undo/redo moves, lock/unlock, rotate +15°, resize/label dialog, remove, add verified equipment, live validation/BOM sidebar and SVG/3D exports.
  - Works on desktop three-panel layout and a stacked mobile-width layout.
- **Tests**
  - `design_planner.test.ts` — 26 tests (validation, 3 event types, capacity honesty, exits, equipment grounding, revisions, locks, forged metadata, SVG/3D renderers).
  - `design_routes.test.ts` — 9 integration tests (admin auth, equipment CRUD/CSV, venue resolution, ownership, preview/generate, revision flow, exports).
  - Plus `architecture.test.ts` and `security_vulnerabilities_hardening.test.ts`: 44/44 tests total pass; `npx tsc --noEmit` clean; Flutter web release build succeeds.

**Not built yet (next slices)**
- In-canvas resize handles / multi-select / direct adding from a palette on the canvas (current add comes from the sidebar library and resize via dialog).
- Interactive 3D orbit viewer in Flutter web (currently exact 3D snapshot SVG + scene JSON export).
- PDF/DXF export of the new plan document (existing spatial CAD service remains separate).
- AI Design Director / Critic integration with the design document and golden-set evaluation runner.
- Cabaret/cocktail and classroom seating templates; more equipment category templates; Android parity.

### 20.1 Open ground / open sky support (23 Dec 2026)

- Room can now be marked `openSky` (open ground / open-air venue): no ceiling height or limit is applied.
- Backend stores `room.openSky: true`, `ceilingHeightM: null`; any supplied ceiling is ignored in open-ground mode and the plan records that heights are not roof-constrained but ground support, anchoring, wind loading and weather safety still need professional verification.
- Venue spatial profiles with `openSky`, `openGround`, `isOpenAir` or `ceilingHeightM: 0` resolve as open ground.
- 2D SVG/PDF-plan SVG header shows "Ceiling: open ground / open sky (no ceiling limit)"; 3D scene JSON exposes `openSky` and null ceiling, raises camera presets and skips indoor wall/roof outlines in the isometric snapshot.
- Flutter Space Planner adds an **Indoor venue / Open ground** selector; ceiling field is hidden on open ground and saved plans show an "Open ground · no ceiling limit" badge.
- Tests: design suites now 37 tests pass (planner/renderer/routes); `npx tsc --noEmit` clean.

---

## 21. Editor & Export Upgrade — Priority 1 Delivered (23 Dec 2026)

**2D editor upgrades**
- In-canvas corner resize handles and a top rotation handle; handles respect object rotation; dragging on empty floor starts marquee selection; shift/ctrl tap adds/removes from selection.
- Multi-select drag moves the whole unlocked selection together; locked objects stay fixed.
- Align tools: left, right, horizontal centre, top, vertical centre. Distribute horizontally / vertically for 3+ objects.
- Copy/paste duplicates objects server-side (`duplicate` operation) preserving equipment link, seating metadata and BOM derivation; copied items get new IDs and clear lock.
- Keyboard shortcuts: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo, Ctrl/Cmd+C copy, Ctrl/Cmd+V paste, Ctrl/Cmd+A select all visible, Delete/Backspace remove, Escape clear selection.
- Layer & view panel: per-layer visibility toggles (Stage, Seating, FOH, Aisles, Décor, Catering, Equipment, Power, Rigging, Annotation), Grid, Labels, Dimensions and Snap 0.25m toggles.
- Full undo/redo uses server revision history: every edit (move, resize, rotate, lock, add, duplicate, remove) can be undone/redone, not just moves. Locked objects still reject edits server-side.

**Revision history & concurrency**
- Firestore collection `event_design_revisions` stores snapshots + metadata; `GET /api/design/:id/history` lists versions; `POST /api/design/:id/restore` restores any version as a new forward revision (old snapshots preserved).
- UI “Version history” panel shows versions/labels and a Restore button; current version marked.
- Every revision accepts `expectedVersion`; stale edits return HTTP 409 `DESIGN_VERSION_CONFLICT` and do not write.
- Legacy plans lazily get an initial snapshot before their first new revision.

**Exports**
- PNG 2D plan image (sharp rasterises the exact 2D SVG; 2200px wide).
- Vector PDF plan pack (floorplan page + schedule page with BOM, checks, assumptions and disclaimer) via PDFKit.
- DXF R12-compatible ASCII CAD drawing in metres with layers for room, aisles, exits, stages, seating, FOH, equipment, power, rigging; disclaimer text inside drawing.
- Existing SVG 2D, SVG 3D snapshot, 3D scene JSON retained. UI download menu now lists PNG, PDF, DXF, SVG, 3D SVG and 3D JSON.

**Tests**
- Backend design suites: 39 tests pass (27 planner/renderer + 12 route/integration) including duplicate metadata, history, restore, stale-version 409, PNG/PDF/DXF signatures and `/Count` pages.
- `npx tsc --noEmit` clean; Flutter web release build succeeds.

**Still open from the previous list**
- Event-specific/cabaret/cocktail/classroom templates; true persistent grouping; in-room polygons/columns.
- Stage plot/stage flow, ROS/logistics/safety engine wiring.
- Interactive 3D viewer/GLB.
- Full plan pack composer + AI agents.
- Kits, vendor gear upload/AI spec reader, venue/event picker UI.
- Golden-set evaluation/feedback loop, Android parity, UI automated tests.

---

## 22. Priority 2A — Picker, templates, kits & CSV upload (23 Dec 2026)

**Venue & event picker (customer Space Planner)**
- New `GET /api/design/venues` returns venues that have a usable spatial profile (dimensions/ceiling/openSky/source); venues without dimensions are excluded.
- New `GET /api/design/events` returns the signed-in user's events (title, guest count, date, mapped event type where known, venueId, workflowId), with legacy `userId` fallback query.
- Setup panel now has optional **Load from saved event** and **Use venue spatial profile** dropdowns. Selecting an event fills title/guest count/event type and links `eventId`/`workflowId`; selecting its venue or a venue loads length/width/ceiling/open ground. Generated plans persist linked `eventId`, `workflowId`, `venueId`.

**More layout templates**
- Added `cabaret` (1.5m tables, 6 seats, 1.4m spacing), `classroom` (1.8m × 0.5m tables, 2 seats each, 1.0m row gap) and `cocktail` (0.8m highboy tables, 4 standing guests each, no chair BOM line).
- Planner uses matching verified equipment categories (`cabaret_table`, `cocktail_table`, `classroom_table`) when present or marks clear assumptions; new category templates added to Admin equipment.
- Capacity shortfall stays explicit; UI labels cocktail mode as highboy standing capacity. Exhibition mode still returns a clear "not available yet" error.

**Admin Kits / Packages**
- New Firestore `equipment_kits` + `EquipmentKitService`; kit CRUD under `/api/admin/equipment/kits`; customer planning catalog `/api/design/kits` expands verified+active kits with item dimensions/prices and a total only when all items are priced.
- Kits require at least one item, whole quantities 1–1000, and only verified+active equipment; duplicate lines merge quantities.
- Admin → Catalog & KYC → **Kits** tab: create/edit/delete kits, select equipment with quantities, verified/active controls, total price preview and ready/inactive status.

**CSV file upload**
- Admin equipment CSV import now has a **Choose CSV file** picker on web (reads file text into the reviewed textarea) in addition to paste import; per-row validation report unchanged.

**Tests/verification**
- Backend design suites: 42 tests pass across planner and route suites (incl. new layout modes, venue/event picker, kits catalog).
- `npx tsc --noEmit` clean; Flutter web release build succeeds.

**Still open**
- Vendor gear-list submission/approval workflow, AI spec-sheet draft reader, exhibitor/booth layout mode.
- Planner-side adding full kits as one action (kits are currently exposed in admin + catalog API).
- Stage plot/flow + ROS/logistics/safety wiring; interactive 3D/GLB; full plan pack + AI agents; golden-set evaluation; Android/UI tests.

---

## 23. Priority 2B — Vendor gear review, planner kits & approval queue (23 Dec 2026)

**Vendor gear submissions**
- New vendor APIs under `/api/design/vendor/equipment` (authenticated vendor/admin): list own submissions, submit new gear, edit/delete unapproved drafts, fetch category templates.
- Vendors cannot self-verify or self-activate; server forces `source: "vendor"`, `verified: false`, `active: false`, vendorId from vendor account/claims.
- Vendor identity falls back to `vendors` lookup by `userId`; cross-vendor edits/deletes return 403.
- Approved items and admin-managed items are locked for vendors (409 `VENDOR_GEAR_LOCKED`); admin API remains the approval path.
- Vendor app: new **Gear & equipment** screen (`/vendor/gear`) reachable from Vendor Dashboard appbar. Submit/edit/delete draft gear with dimensions, clearance, weight, power, price and review notes; shows pending/approved status.
- Admin Equipment & Kits tab: **Pending vendor gear** filter pill, vendor pending/approved badges, and a one-click **Approve vendor gear** action (sets verified + active via admin API).

**Planner kits**
- Customer Space Planner now loads verified kits from `/api/design/kits` and shows **Kits & packages** in the library panel.
- **Add kit to plan** auto-places all kit units into free floor space avoiding existing objects/aisles/exit clearance, capped at 60 individual units per action; server still validates dimensions, pricing/provenance and collisions.
- Added units are selected automatically for dragging; kit additions are a single revision (full undo/redo/history supported).

**Tests/verification**
- Backend design suites: **43 tests pass** (planner + route/vendor/kits/history/export suites); `npx tsc --noEmit` clean.
- Flutter web release build succeeds; admin/vendor/planner analyze has no errors or warnings.

**Still open**
- AI spec-sheet draft reader (PDF/image/plain text → draft equipment form) and vendor gear CSV upload.
- Exhibition/booth layout mode.
- Stage plot/flow + Run-of-Show/logistics/safety integration; interactive 3D/GLB; full plan pack + AI agent wiring; evaluation loop; Android/UI tests.

---

## 24. Priority 3 — Full plan pack, 3D viewer/GLB, spec drafts, evaluation loop (23 Dec 2026)

**Exhibition layout**
- Added `exhibition` mode: deterministic booth grid (default 3×3m, 1.5m aisles, 1 booth per 20 expected visitors as an explicit assumption) plus a standing/circulation area at 0.5 m² per visitor. Capacity shown as seated/standing; exhibition capacity appears in critique/evaluation and is honestly shortfall-checked.
- Added `exhibition_booth` equipment template; UI layout dropdown includes Exhibition / expo.

**Stage plot, show flow, safety & critique**
- New deterministic `design_planning_extras.ts`:
  - Stage plot: upstage/centre/downstage zones, wing zones when stage width allows, presenter/AV marks, load-in path from the nearest exit to stage, cue points linked to stage/FOH IDs, open-stage notes.
  - Run-of-Show generator anchored to doors open (negative times before doors) for wedding, conference and birthday; zones/cues/owners linked to stage/FOH object IDs.
  - Safety screening: inherits geometry validation, estimates farthest-corner travel distance to nearest exit (warning >30m), open-ground weather warning, assumed-exit warning, rigging review note; preliminary pass/review status.
  - Deterministic Plan Critique: 0–100 score, grade, pass/review checks, strengths and improvement actions (capacity, conflicts, unpriced BOM, assumptions, exits, stage/ROS presence).
- `GET /api/design/:id/plan-details` returns stagePlot, runOfShow, safety and critique for the saved design (owner/admin).
- PDF plan pack now contains: 2D floorplan, BOM + checks, Stage Plot & Run-of-Show, Safety Screening & Critique (multi-page PDF).
- Space Planner sidebar shows a "Stage flow, safety & critique" card with score/grade, safety status, stage zones, ROS blocks, critic suggestions and safety findings.

**Interactive 3D + GLB**
- New Flutter `Design3DViewer`: drag to orbit, scroll/pinch to zoom, presets Overview / Stage / Audience / Top, depth-sorted shaded faces, floor grid and open-ground/ceiling summary. Toggle 2D Edit ↔ 3D Preview in the canvas header.
- New binary glTF 2.0 (GLB) exporter (`/export?format=glb`) with one colored box mesh from the saved layout and floor plane; download menu includes "Download 3D model (GLB)".

**Equipment spec draft & vendor CSV**
- New deterministic spec-text extractor `equipment_spec_reader.ts` (no LLM calls): reads name, category keywords, W×D×H (mm/cm/m), weight, power (W/kW), voltage, phase, price (INR/Rs) from pasted text; missing required fields return 422 with explicit missingFields rather than guesses.
- `POST /api/admin/equipment/spec-draft` creates `source: ai_draft`, unverified + inactive draft only when required fields exist. Admin Equipment UI adds **Spec draft** dialog.
- Vendor gear CSV import endpoint (`POST /api/design/vendor/equipment/import`) validates row by row and forces created rows to `source: vendor`, unverified, inactive drafts; Vendor Gear screen adds CSV upload dialog with web file picker and paste.

**Feedback loop & golden-set evaluation**
- `DesignEvaluationService` stores customer feedback (`accepted` / `edited` / `rejected`, optional reason + tags) in `event_design_feedback` with plan version/mode/critique score; `POST /api/design/:id/feedback`, admin `GET /api/design/feedback-summary`.
- 9-scenario golden set (wedding banquet, open-ground cabaret, cramped shortfall, conference theatre, classroom, cocktail, exhibition, no-stage, open-ground birthday) evaluates geometry, capacity matches objects, capacity honesty, unique IDs, BOM math, safety disclaimer/critique and open-ground notes. Admin `POST /api/design/evaluate` stores run in `event_design_evaluation_runs`; `GET /api/design/evaluate/latest` returns latest.
- UI feedback buttons (Accept / Needs edits / Reject) in the critique panel; notes dialog writes to feedback API.

**Tests/verification**
- Backend design suites: **45 tests pass** (new tests for exhibition, GLB binary/JSON chunk, plan-details, feedback/evaluation admin guards, spec draft, vendor CSV drafts).
- New Flutter test `test/features/user/design_studio_test.dart`: model parsing + interactive 3D viewer widget test — **2/2 pass**.
- `npx tsc --noEmit` clean; Flutter web release build succeeds.

**Honest remaining gaps**
- Spec-sheet reader accepts pasted text; PDF/image OCR/vision extraction is not implemented.
- The "Critic" is deterministic, not an LLM agent; existing 14 LangGraph agents are not yet wired to call Space Planner tools mid-conversation.
- Android uses the shared Flutter UI/code, but a native APK build/device test has not been validated on this host.

---

## 25. Final Batch — AI review bridge & status notes (23 Dec 2026)

- Added `design_ai_review_service.ts` (`POST /api/design/:id/ai-review`): optional LLM Design Director/Critic receives only deterministic plan facts and may return theme ideas / layout suggestions / risk notes; strict shape validation; never edits geometry/BOM/safety. With no provider key, provider failure or bad output it fails closed to deterministic critique and labels the mode honestly.
- Space Planner critique panel has **AI review ideas** button and displays LLM or fallback suggestions with the note that suggestions do not override geometry/BOM/safety checks.
- Backend design tests: 45 pass (incl. AI review owner guard + fail-closed fallback test); `tsc` clean; Flutter test 2/2; web build/deployed.
- Android native validation: AGP upgraded to 9.1.1 for Flutter SDK compatibility; Gradle then failed while compiling the `jni` plugin because the Windows host paging file ran out of memory (`DOS error 1455` / `JdkImageTransform`). Code is shared Flutter UI; no APK artifact was produced on this host.
- Known remaining gaps: PDF/image OCR/vision spec reader (pasted text extraction is implemented); true APK build/device test requires a host with sufficient memory/swap.

---

## 26. Whole-App Gap Pass - Honesty, Chat Tools & Operations Linking (23 Dec 2026)

**P0 honesty and onboarding**
- Removed the hidden live Run-of-Show demo fallback on the backend: `GET /api/operations/session/:eventId`, the SSE stream and CSV/PDF exports now return `404 LIVE_SESSION_NOT_FOUND` when no session was created. `POST /session/create` and `POST /api/design/:id/sync-operations` remain the only ways to create one.
- Flutter `LiveOperationsClientService` no longer has `_mockSessions`/`_generateDemoSession`; it calls the real backend and surfaces errors. `LiveRunOfShowScreen` and `CrewStationScreen` accept an injectable service for deterministic widget tests and show honest error/empty states.
- Locked `/api/seed` to explicit local `development`/`test` only (`seed_guard.ts`); unset/staging/production return `403 SEED_DISABLED`.
- Vendor availability onboarding enforced: unconfigured vendors get empty days/hours and `defaultCapacity: 0` (no fabricated Mon-Sat 09:00-21:00 or `updatedBy: system`); saving requires explicit days/hours/capacity; vendor profile gets `availabilityConfigured: true`; admin activation returns `409 VENDOR_AVAILABILITY_REQUIRED` until availability is configured; booking/reservation paths fail closed for unconfigured vendors. New vendor signups are guided to `/vendor/availability` and stale scaffold values are not presented as saved configuration.
- Live Ops sessions now persist snapshots to Firestore `live_operations_sessions` and reload into memory after restart; mutations hydrate from durable storage first.

**AI & planner bridge**
- Added `space_planner_agent` LangGraph node (15-node graph) that auto-calls owner-scoped `createSpacePlanTools` when a user asks for a floor/space/layout plan or sends a sanitized `spacePlanRequest`. Draft/summary/suggest tools are wired; missing room dimensions are skipped honestly and never invented; drafts are emitted as `requires_review` `spatial_layout` artifacts.
- Wired `generateConceptVisualTool` into `event_planning_agent` instead of calling the image service directly.
- Strengthened multi-discipline engineering audit: placeholder-input runs are labelled illustrative and carry `engineeringSafetyScore: null` / `complianceStatus: not_evaluated_missing_event_inputs` so they can never be read as an event-specific safety score.

**Planner to Event / Live Ops / Procurement**
- `POST /api/design/:id/sync-operations` now returns `linkage` and actually links the plan: writes `requirements.spacePlan`, a `spatial_layout` artifact, `stagePlot`, `runOfShowDraft`, `logisticsDraft` to the event; creates a Live Operations session from the deterministic Run-of-Show draft when no session exists (never overwrites an existing live session); and builds draft RFQ packages from the BOM (`VendorRfqService.createDraftRfqBatch`) in `draft` status with no vendor dispatch/notifications.
- Space Planner UI reports review queue + event linking + live session + draft procurement package count and offers **Open procurement draft** after sync.

**Admin quality, spec fallback, UI cleanup**
- Added Admin > Security & audit > **Space planner QA** tab (`admin_design_quality_tab.dart`) showing latest golden-set evaluation, failure clusters, scenario checks, user feedback counts/tags, and a Run evaluation action.
- Admin Equipment spec draft dialog: explicit web-only file picker notice on non-web platforms (no dead button), **Paste from clipboard** action, scanned-PDF guidance, and fail-closed vision error copy.
- Signup screen centered card capped at 460 px on desktop.
- Archived legacy `eventology_app/backend/` and the three unreferenced prototype packages under `archive/`; `packages/eventology-mcp` remains.
- WhatsApp rate limit and Instagram dedupe/rate limit now persist through Firestore (`channel_guard_service.ts`) with in-memory fallback; Firestore rules add explicit backend-only denies for new collections.
- Updated suite test expectations to the current honest UI copy (no demo preview, real invoice/payment copy, real vendor availability copy) and fixed a real Flutter layout assertion (ListTile inside DecoratedBox) in the admin cancellation queue.

**Tests/verification**
- Backend non-emulator Jest: **66 suites / 744 tests passed**; added `live_operations_no_demo.test.ts`, `seed_guard.test.ts`, `space_planner_chat_tools.test.ts`, plus new design linkage assertions.
- Emulator suites (real local Firebase Auth + Firestore): **2 suites / 37 tests passed** → combined **68 suites / 781 tests**.
- `npx tsc --noEmit` clean.
- Flutter full suite: **23 test files / 161 tests passed**; added Admin QA widget test; web release build succeeded and deployed.
- Honest remaining gaps: live payouts/live refunds still disabled (`payout_not_configured`) pending RazorpayX/credentials and policy approval; Firebase console sign-in providers/domains and real authenticated production click-through still need account/console access; signed Android release/Play upload and iOS TestFlight still need signing keys/macOS; 3D is still deterministic boxes (no detailed equipment GLB models), room geometry is rectangular only, planner sharing/comments are not built, long AI runs remain synchronous (no external job queue), and no external monitoring/alerting/cost dashboards are configured.

---

## 27. Second Gap Pass - Live Payment Adapters, Sharing, Walkthrough, Jobs & Observability (24 Dec 2026)

**Payments**
- Added `payment_provider_service.ts`: RazorpayX payout flow (contact -> fund account -> payout with idempotency header) and Razorpay refund API with Basic auth; all credentials read from env and fail closed (`payout_not_configured`) when absent or placeholder.
- `settlement_service.executeDisbursement` now submits live RazorpayX payouts when configured, stores provider payout reference/status in settlement metadata, blocks incomplete vendor bank details honestly, and is idempotent on duplicate disburse calls. Added verified `POST /api/settlements/webhook/razorpayx` (HMAC, payout.processed -> reconcile paid; payout.failed/reversed -> failed with audit).
- `cancellation_service.executeRefund` now sends real Razorpay refunds when live payment credentials are configured, and never simulates refunds in production; dev/test simulation remains explicit. Route message differs for simulated vs live.

**Planner collaboration, 3D & evaluation loop**
- Added owner/admin share links (`view` / `comment`), list/revoke, plan comments, and public token-gated read-only shared plan endpoints; revoked links fail immediately; share tokens are high-entropy and collections are backend-only. Flutter gained Share & comments dialog, public `?sharedPlan=` query / `/shared-plan/:token` read-only screen using disabled DesignCanvas, comments UI, and DesignApiService methods. New widget tests cover sharing and shared comments.
- Enhanced Design3DViewer: equipment-aware geometry (round tables as cylinders, chairs with backrests, bright LED walls, speaker grilles, stage decks with trim, truss end frames, lighting fixtures), floor shadows, and first-person **Walk** mode at 1.65m eye height with on-screen movement controls. GLB exporter now includes KHR_lights_punctual directional lights, perspective camera, and per-object/material metadata extras alongside COLOR_0 geometry.
- Space Planner kit adds carry kit id/name/item grouping metadata on placed objects.
- AI review prompt now retrieves aggregated feedback summary and latest golden evaluation failure clusters as non-authoritative hints (`DesignEvaluationService`), never overriding deterministic geometry/BOM/safety.

**Durable jobs, observability, notifications**
- Added `agent_jobs` durable Firestore job queue + `POST /api/agent/jobs`, `GET /api/agent/jobs`, `GET /api/agent/jobs/:jobId`; worker polls queued jobs, claims them, stores completed / awaiting_approval / failed states, and polls on startup (`AgentJobService.startWorker`). Graph interrupts mark jobs awaiting approval instead of losing work.
- Added request metrics middleware and `/api/metrics` Prometheus text + `/api/metrics/summary` (optional `METRICS_TOKEN`), integration configured gauges, uptime, route counts/errors/duration; optional throttled webhook alerts via `ALERT_WEBHOOK_URL`. `/health` now reports uptime/timestamp.
- Added notification delivery adapters: Resend email (fail closed / honest errors), Firebase Cloud Messaging multicast push when configured, device token registration/removal endpoints, delivery-status endpoint, and procurement email dispatch hook. New env keys documented in `.env.example`.
- Android Gradle release signing now reads `android/key.properties` if present (example file added); no keystore generated.

**Verification**
- Backend non-emulator: **71 suites / 761 tests passed** (added provider live, settlement live payout, observability, notification delivery, agent job service, design collaboration tests).
- Emulator suites: **2 suites / 37 tests passed** → combined **73 suites / 798 tests**.
- `npx tsc --noEmit` clean.
- Flutter: **24 test files / 164 tests passed** (new design collaboration/3D walk tests); analyzer clean for changed areas.
- Web release built/deployed (`8f6a223`) and live checks passed (`/health` 200 uptime, `/api/metrics` 200, invalid shared token 404, notification status 401); 100/100 health load probes at concurrency 10 (p50 297ms, p95 1128ms). Android debug APK rebuilt in 84.9s (204,656,628 bytes).

**Still external / not claimed**
- Actual RazorpayX payouts/refunds require production credentials + nodal/policy sign-off; configured paths are tested with mocked providers only.
- Firebase Console sign-in provider/domain verification and authenticated production click-through need real credentials/console access.
- Signed release APK/AAB and iOS TestFlight require an upload keystore/passwords, Play account, macOS/Xcode/signing; only the signing hook + debug APK are available.
- Rooms remain rectangular-only; 3D is stylized primitive geometry (not photorealistic equipment CAD models); shared plans are read-only + comments (no live multi-user co-editing).
- Job worker is Firestore-backed polling in the backend process (no external Redis/BullMQ), and external monitoring/alert service, real email/FCM providers, WhatsApp/Instagram tokens still require deployment credentials.

---

## 28. Eventalogy Roadmap Pass 1 - 24 Dec 2026

- Added single admin approval gate (`plan_approvals`) between customer AI-plan approval and partner inquiries; `PlanApprovalService` dispatches enquiries/notifications/audit atomically on approve and blocks rejected requests.
- `orchestrator_agent` no longer routes approved plans to `booking_agent`; safety holds still route to `technical_review_agent` before admin queue. Approval agent queues plan for admin and logs queue errors without losing customer decision.
- Rewrote `event_intake_agent` prompt to ask facts in fixed order (event type, location, date, guests, budget, services), with own-room length/width/height asked before photos; custom-space schema now preserves `shape`, `notchWidthFt`, `notchDepthFt`.
- Added first-party analytics service/routes, consent-gated website/Flutter trackers, admin analytics tab, and privacy policy analytics section.
- Added measurement-first `room-estimate` draft endpoint (dimensions first, 2-4 photos, optional L-shape notch) and L-shape room support in design planner/service/types; `dark`/CAD realism still primitive.
- Brand rename to Eventalogy in visible strings; Flutter partner/customer variant entrypoints added; Firestore rules restrict direct enquiry creation and new backend collections.
- Verification: backend 75 suites / 776 non-emulator tests pass; Flutter 165 tests pass; website production build succeeds. No deploy/APK per instruction.
