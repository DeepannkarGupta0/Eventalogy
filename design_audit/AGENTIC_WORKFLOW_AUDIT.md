# Eventology Agentic Workflow, Engineering & Event Design Audit

**Date:** 2026-12-17  
**Scope:** Full-stack audit of `eventology_backend` (LangGraph orchestration, LLM agents, physics/safety/logistics engines, CAD/3D/CV/PDF/visual pipelines) and `eventology_app` (Flutter AI Workspace & Technical Floorplan Viewer).  
**Baseline Verification:**
- **TypeScript Build (`eventology_backend`):** `npm run build` (`tsc`) **PASSED** (exit code `0`, 19s).
- **Jest Engineering & Spatial Suites (`eventology_backend`):** **14 / 14 Suites Passed**, **120 / 120 Tests Passed**, **0 Failed**, **0 Skipped** (104.607s).
- **Detailed Sub-Reports:** [`_part_graph_audit.md`](./_part_graph_audit.md) | [`_part_physics_audit.md`](./_part_physics_audit.md) | [`_part_cad_design_audit.md`](./_part_cad_design_audit.md)

---

## Executive Summary & Scorecard

Eventology already possesses an unusually strong **deterministic engineering core**: 120 passing unit/integration tests covering NBC 2016 life-safety egress, IS 875 Part 3 wind load & ballast, two-leg bridle rigging, 3-phase unbalanced electrical & voltage drop, acoustic raytracing, CPM scheduling, 2D AABB/sightline constraint solving, and SMPTE stage cues.

However, **the end-to-end agentic workflow and design pipeline are severely disconnected** between the LLM orchestration layer, the deterministic engines, and the Flutter UI. Critical data is silently dropped or replaced by hardcoded fallbacks at multiple handoffs.

| Dimension | Score | Current State Summary |
| :--- | :---: | :--- |
| **LangGraph Orchestration & State** | **5.5 / 10** | 14-node `StateGraph` with `Send[]` fan-out and `interrupt()` HITL gates, but additive reducers break stage invalidation & retries, L207 crashes on `.push()`, and partial `specialist_search` deadlocks. |
| **Custom Room (`customSpace`) Support** | **0 / 10** | `customSpace` (`setting`, `lengthFt`, `widthFt`, `ceilingHeightFt`, `photos`, `notes`) has **0 references** in `eventology_backend/src` and is dropped end-to-end. |
| **Engineering & Physics Formulas** | **8.0 / 10** | 120/120 tests pass with strong electrical, rigging, CPM, and NBC 2016 math; gaps exist in cross-service occupant-load divergence, zero-base wind ballast, and 3D truss ceiling clamping. |
| **CAD, 3D Elevation & Blueprint CV** | **4.0 / 10** | Strong standalone serializers/solvers, but 3D DXF corrupts end coords (`20`/`30`), 3D scene always falls back to `25×40×6m`, CV drops images `>80KB`, and `SpatialConstraintSolver` is unwired. |
| **Visual Generation & PDF Deliverables** | **3.5 / 10** | Single concept image behind an opt-in flag (no moodboards, ephemeral URLs); `PdfGeneratorService` outputs hardcoded compliance/BOM/CPM tables regardless of actual event results. |
| **Flutter AI Workspace & CAD Viewer** | **3.0 / 10** | `ai_workspace_screen.dart` renders artifacts as inert `ListTile`s; `event_detail_screen.dart` feeds `InteractiveTechnicalFloorplanViewer` a hardcoded `mockLayout` with fake `SnackBar` buttons. |

---

## 1. End-to-End Agentic Workflow & LangGraph Audit

### 1.1 Critical Orchestration & State Bugs
1. **Stage Invalidation Is a No-Op (`src/graph/state.ts:427-430`, `src/agents/orchestrator_agent.ts:281, 382`):**
   - `completedTasks` uses an additive union reducer: `(curr, update) => [...new Set([...curr, ...update])]`.
   - When `orchestrator_agent.ts` filters out invalidated stages during reassessment or `isVerificationStale` and writes `stateUpdates.completedTasks = filteredArray`, the reducer unions it back with `curr`. Downstream agents (`venue_agent`, `engineering_verification_agent`, `logistics_agent`) are never re-run.
2. **Failed Task Retries Loop Infinitely (`src/graph/state.ts:431-434`, `src/agents/orchestrator_agent.ts:321-325`):**
   - `failedTasks` uses the same additive union reducer. Even if a retried agent succeeds, its name remains in `failedTasks`, causing `orchestrator_agent` to keep retrying `state.failedTasks[0]` until `retryCount >= 3` halts the workflow.
3. **Unchecked `.push()` Crash (`src/agents/orchestrator_agent.ts:207`):**
   - In the `isUnsupportedModification` branch (`(state.createdBookingIds ?? []).length > 0`), `stateUpdates.conversationHistory.push(...)` is called when `stateUpdates.conversationHistory` is `undefined`, throwing a `TypeError`.
4. **Partial `specialist_search` Deadlock (`src/agents/orchestrator_agent.ts:433-438`):**
   - Dispatching `specialist_search` requires **none** of `venue_agent`, `vendor_agent`, `service_agent` in `completedTasks`; advancing to `availability_agent` requires **all three**. If 1 or 2 complete and another fails/is missing, routing falls through to `"__end__"`, silently terminating the workflow.
5. **Non-ISO Date Crash (`src/agents/booking_agent.ts:47`):**
   - `new Date(dateStr).toISOString()` throws `RangeError: Invalid time value` on freeform dates (e.g., `"December 2026"`).

### 1.2 `customSpace` End-to-End Drop Trace
A search across `eventology_backend/src/**/*.ts` for `customSpace`, `lengthFt`, `widthFt`, and `ceilingHeightFt` found **0 matches**:
- **`state.ts` (`EventRequirements`, L7-15):** No `customSpace` field exists.
- **`agent_routes.ts` (`prepareChatExecution`, L232-299):** If `eventType`, `location`, `guestCount`, and `dateStr` are seeded via `initialRequirements`, `userMessage` is cleared to `""` (L256), skipping intake and dropping any dimensions/notes in the message; on existing threads (`L323-334`), `initialRequirements` is ignored.
- **`event_intake_agent.ts` & `orchestrator_agent.ts` (`ReassessmentSchema`):** Neither asks for nor extracts `customSpace` (`setting`, `lengthFt`, `widthFt`, `ceilingHeightFt`, `photos`, `notes`).
- **`venue_agent.ts` & `budget_agent.ts`:** Always search catalog venues and price catalog rentals rather than supporting a user-supplied private/custom space (`venueRental = 0`) or filtering venues by room geometry.
- **`engineering_verification_agent.ts` & `logistics_agent.ts`:** Never convert `lengthFt`/`widthFt`/`ceilingHeightFt` to meters; fall back to `25m × 40m × 6m` and run outdoor wind-load checks unconditionally (`L1371`, `forecastWindSpeedKmph: 35`) regardless of indoor vs. outdoor `setting`.

### 1.3 LLM Provider, Agent Reliability & API Sync Gaps
- **Unused Role-Based Routing (`src/llm/provider.ts:20-39`):** `resolveModelForRole` defines distinct models for `"chat"`, `"planning"`, `"engineering"`, `"budget"`, and `"fast"`, but **0 agents** pass `role` to `getLLMProvider(...)`. All agents fall back to `OPENROUTER_MODEL || "openai/gpt-4o-mini"` with no runtime fallback to Gemini on 429/5xx errors.
- **Silent Empty Fallbacks (`8 of 9` LLM agents):** Only `event_intake_agent.ts` retries with forced `tool_choice` when the LLM replies with plain text. `event_planning_agent`, `venue_agent`, `vendor_agent`, `service_agent`, `availability_agent`, `budget_agent`, `booking_agent`, and `communication_agent` all have dead `const llm = ...` bindings, lack forced `tool_choice` retries, and mark `completedTasks` even when returning empty fallback objects (`requiredServices: []`, `candidates: []`, `totalEstimatedCost: 0`).
- **Additional Agent & Route Gaps:**
  - `budget_agent.ts` (`BudgetOutputSchema`, L23-29) does not populate `electricalSpec` or `riggingSpec` expected by `engineering_verification_agent.ts` (L199).
  - `availability_agent.ts` (L125) hardcodes `serviceId: ""` on `vendorAvailabilityResults`.
  - `agent_routes.ts`: `/approve` and `/approve/stream` do not sync `artifacts` back to `events/{eventId}` like `/technical-reviews/sign-off` does; `/technical-reviews/sign-off` lacks a `/stream` endpoint.
  - `src/graph/routing.ts` (L1-36) is dead code referencing legacy node names.

---

## 2. Engineering & Mathematical Formulas Audit + Test Results

### 2.1 Test & Build Verification
- **`npm run build` (`tsc`):** Passed (exit code `0`).
- **Jest Physics, Spatial & Logistics Suites (`npx jest --runInBand ...`):** **14 / 14 suites passed, 120 / 120 tests passed, 0 failed, 0 skipped** (104.607s):
  - `physics.test.ts`, `physics_bridle_voltage_drop.test.ts`, `acoustic_raytracing.test.ts`, `wind_load_ballast.test.ts`, `life_safety_egress.test.ts`, `spatial_egress_engine.test.ts`, `spatial_constraint_solver.test.ts`, `spatial_3d_elevation.test.ts`, `logistics_scheduling.test.ts`, `curfew_compression.test.ts`, `specialist_engineering_mechanics.test.ts`, `specialist_engineering_services.test.ts`, `engineering_verification_bridle_voltage_integration.test.ts`, `stage_cue_engine.test.ts`.

### 2.2 Formula Coverage & Identified Gaps
Core formulas in `ElectricalEngineeringService` (1φ/3φ balanced & unbalanced phasors, copper/aluminum voltage drop, Indian DG sizing), `RiggingEngineeringService` (static beam reactions, 2-leg bridle tensions & apex/angle checks), `StructuralStagingService` (deck UDL, column sightline shadow cones, totem ballast), `CPMSchedulerService` (3-color DFS cycle check, Kahn's topological sort, forward/backward pass), and `AccessibilityService` (ADA/NBC wheelchair counts & 1:12 ramps) are mathematically sound and well-guarded.

The following **formula and edge-case defects** were identified:

| Severity | Service / File | Finding |
| :---: | :--- | :--- |
| **High** | `LifeSafetyPhysicsService` vs. `SpatialEgressEngine` vs. `EventCuratorOversightService` | **Occupant Load & Exit Width Divergence:** NBC 2016 `LifeSafetyPhysicsService` uses `0.65 / 1.40 / 1.80` m²/person and `6.5` mm/person (level) / `10.0` mm/person (stair); `SpatialEgressEngine` uses `0.6 / 1.5 / 0.3 / 2.0 / 1.0` m²/person and `50 pax / 0.5m` (`10.0` mm/person) for level exits; `EventCuratorOversightService` uses `1.2 / 0.8 / 0.65` m²/person. |
| **High** | `WindLoadBallastService` (`wind_load_ballast_service.ts:95-125`) | **Zero-Base Fallback & Missing Input Guards:** No validation for `<= 0` dimensions or negative wind/weight. If `baseWidthM === 0` or `baseDepthM === 0`, `pivotArm = 0` and line 118-120 falls back to `minTotalWeightNeededKg = totalDeadweightKg`, reporting `ballastDeficit = 0` instead of failing closed. Also uses `9.81` instead of `STANDARD_GRAVITY_M_S2` (`9.80665`). |
| **Medium** | `Spatial3DGenerator` (`spatial_3d_generator.ts:181`) | **Truss Trim Uses `roomDepthM` Instead of `roomHeightM`:** `defaultElevation` computes `trussTrimHeightM: Math.min(roomDepthM * 0.65, 7.5)`, which can place overhead truss above `roomHeightM` in low-ceilinged halls. No guard for `roomHeightM <= 0` or outdoor venues. |
| **Medium** | `CurfewCompressionEngine` (`curfew_compression_engine.ts:94-105`) | **Elapsed Time Double-Counting & Midnight Wrap:** Adds `elapsedSinceGo` and then adds the full `cues[currentIdx].durationSeconds`; `timeToSeconds` (`[0..86400)`) breaks on post-midnight curfews (e.g., `"01:00:00"`); single-pass cap does not redistribute unrecovered seconds. |
| **Low** | `AcousticRaytracingService` (`acoustic_raytracing_service.ts:156`) | **Silent 5m Clamp & Angle Wrap:** Clamps `roomLengthM`/`roomWidthM` to `5.0 m` instead of rejecting invalid `<= 0` dimensions; off-axis calculation lacks `[-180, 180]` modular wrapping (`-170°` vs `+170°` yields `340°`); `ceilingHeightM` input is unused. |
| **Low** | `SpatialEgressEngine` & `EventCuratorOversightService` | **Zero-Guest / Zero-Dimension Silent Pass:** `guestCount = 0` silently skips density/catering checks in `EventCuratorOversightService` and yields a `COMPLIANT` 0-occupant report in `SpatialEgressEngine`. |

---

## 3. Event Design, CAD, 3D Elevation & Visual Generation Audit

### 3.1 Visual Generation & Moodboards
- **Opt-In & Single-Image Limit (`event_planning_agent.ts:179-204`):** Concept visuals only generate when `state.metadata.includeConceptVisual === true`, and only produce **1 image** (no multi-panel moodboards for entrance, floral, table decor, lighting, and stage; `colorPalette` is omitted).
- **Ephemeral URLs & Auth Fragility (`image_generation_service.ts:84-194`):** OpenRouter returns external URLs that are never persisted to `ArtifactStorageService`; Imagen relies on a static hourly `GOOGLE_CLOUD_ACCESS_TOKEN` rather than Google ADC and coerces `"4:3"`/`"9:16"` to `"16:9"`.
- **Unwired Tool (`visual_generation.ts`):** `generateConceptVisualTool` is never invoked by agents, so users cannot refine or regenerate visuals via chat.

### 3.2 CV Blueprint Extraction (`cv_blueprint_extractor.py` & `blueprint_vision_service.ts`)
- **Real Images `> ~60KB` Silently Replaced by Synthetic Hall (`blueprint_vision_service.ts:96-104`):** Only passes `--base64` when `inputBase64.length < 80000` and never uses `--read-stdin`, causing `cv_blueprint_extractor.py:65-86` to draw a synthetic 1600×1000 test hall and report `vision_confidence: 0.96`.
- **Hardcoded Doors & Fabricated Columns (`cv_blueprint_extractor.py:183-230`, `blueprint_vision_service.ts:194-252`):** Both files hardcode 3 doors (ignoring actual wall breaks) and fabricate a 3×2 grid of 6 columns whenever `< 4` columns are detected.
- **No Frontend Upload & Hardcoded Python Path:** No Flutter screen calls `POST /api/artifacts/blueprint/parse`, and `blueprint_vision_service.ts:80` hardcodes `C:\Users\Admin\AppData\Local\Python\bin\python.exe`.

### 3.3 2D CAD, 3D DXF, Constraint Solver & 3D Elevation
- **3D DXF End-Coordinate Bug (`spatial_dxf_serializer.ts:280-289`):** `SpatialDxfSerializer.serialize3D` writes group codes `20` and `30` (start Y/Z) instead of `21` and `31` (end Y/Z) for every `LINE` entity, corrupting 3D DXF exports.
- **3D Scene Field Mismatch (`engineering_verification_agent.ts:1412-1414`):** Reads `venueSpatial.roomWidthM` and `roomLengthM` instead of `VenueSpatialEgressSpec`'s `lengthM` and `widthM`, forcing `Spatial3DGenerator.generate` to always use `25m × 40m × 6m`.
- **Unwired Constraint Solver (`spatial_constraint_solver.ts`):** AABB collision, column clearance, and 3D sightline raycasting are never called by `SpatialLayoutGenerator` or `engineering_verification_agent.ts`.
- **Layout Defaults & Shape Limits:** `engineering_verification_agent.ts:1174-1186` omits `seatingSpec`, `stageSpec`, and `equipmentSpecs`, defaulting every floorplan to `theatre_chairs_only` rectangular rows; non-rectangular rooms (L-shaped, curved, outdoor lawns) are unsupported; `SpatialLayoutGenerator` does not emit Draw.io XML.

### 3.4 Production PDFs, Stage Cues, Storage & Flutter UI
- **Hardcoded PDFs (`pdf_generator_service.ts:180-300`):** `renderTechnicalBriefContent`, `renderBOMContent`, and `renderScheduleContent` output hardcoded compliance matrices (`PASS: Certified Safe`), hardcoded BOMs (`₹ 8,67,000`), and hardcoded CPM samples—even when `status === "requires_review"`.
- **Unwired `StageCueEngine` (`ops/stage_cue_engine.ts`):** Never imported by any agent or API route.
- **Artifact Storage (`artifact_storage_service.ts:89-95, 149-176`):** Hardcodes `.pdf` extensions regardless of `mimeType` and lacks Firebase Cloud Storage fallback on cache miss.
- **Disconnected Flutter UI (`ai_workspace_screen.dart:575-640`, `event_detail_screen.dart:378-474`, `spatial_floorplan_model.dart:212-290`):**
  - `ai_workspace_screen.dart` renders artifacts as non-interactive `ListTile`s (no concept image, floorplan, 3D elevation, Draw.io, DXF, or PDF viewer).
  - `event_detail_screen.dart` passes a hardcoded `mockLayout` (`32m × 20m`) to `InteractiveTechnicalFloorplanViewer` and wires `DXF` / `Edit in Draw.io` buttons to fake `SnackBar`s.
  - `TechnicalFloorplanModel.fromArtifact` discards backend `SpatialLayoutModel` JSON and re-synthesizes generic geometry on the client.

---

## 4. Top Prioritized Upgrades

### P0 — Fix Critical State, Crash & Data Integrity Bugs (Immediate)
1. **Fix `completedTasks` & `failedTasks` reducers in `state.ts`** (support replacement/reset sentinels) so stage invalidation and task retries actually work; fix `orchestrator_agent.ts:207` (`conversationHistory` init), `L433-438` partial `specialist_search` deadlock, and `booking_agent.ts:47` date parsing.
2. **Enforce forced `tool_choice` + failure gating** across all 8 remaining LLM agents so failed extractions do not mark `completedTasks` with empty data; remove dead `llm` variables and `src/graph/routing.ts`.
3. **Fix `SpatialDxfSerializer.serialize3D` group codes (`21`/`31`)** and **`engineering_verification_agent.ts:1412-1414` (`lengthM`/`widthM`)** so 3D scenes and DXFs use real venue dimensions.
4. **Replace hardcoded tables in `PdfGeneratorService`** with live workflow/artifact data, and fix `ArtifactStorageService` MIME extensions + Cloud Storage fallback.

### P1 — End-to-End `customSpace` & Real Blueprint Ingestion
5. **Add `CustomSpaceSpec` (`setting`, `lengthFt`, `widthFt`, `ceilingHeightFt`, `photos`, `notes`) to `EventRequirements` (`state.ts`)** and wire it through intake, reassessment, planning, venue (bypass/adapt catalog search & rental cost), budget, engineering (ft→m conversion, conditional indoor/outdoor wind load), and logistics.
6. **Fix `BlueprintVisionService` stdin piping (`--read-stdin`)** so images `>80KB` are actually processed, remove synthetic test-canvas & 6-column fabrication fallbacks, wire `pyCv.doors` / real wall-break detection, and add a blueprint upload flow in Flutter.

### P2 — Unify Physics Standards & Dynamic CAD/3D/Ops Engines
7. **Unify NBC 2016 occupant load & exit width constants** across `LifeSafetyPhysicsService`, `SpatialEgressEngine`, and `EventCuratorOversightService`, and add fail-closed zero/negative guards to `WindLoadBallastService`, `AcousticRaytracingService` (plus angle wrap), and `SpatialEgressEngine`.
8. **Fix `Spatial3DGenerator.defaultElevation`** (`trussTrimHeightM` bounded by `roomHeightM` with outdoor guard) and **`CurfewCompressionEngine`** (active-cue elapsed time, post-midnight wrap, cap redistribution).
9. **Wire `SpatialConstraintSolver` and `seatingSpec`/`stageSpec` into `SpatialLayoutGenerator`**, add non-rectangular/outdoor zone support, auto-emit Draw.io XML, and wire `StageCueEngine` into a run-of-show API/agent tool.

### P3 — Upgrade Visual Design Studio & Interactive Flutter Workspace
10. **Upgrade `ai_workspace_screen.dart`, `event_detail_screen.dart`, and `TechnicalFloorplanModel.fromArtifact`** to render real backend `SpatialLayoutModel` JSON, `concept_visual` galleries, 3D elevation previews, working Draw.io/DXF/PDF exports, and interactive drag-and-drop layout editing.
11. **Expand `ImageGenerationService` & `event_planning_agent.ts`** to generate multi-panel moodboards (stage, entrance, floral, table decor, lighting) with extracted `colorPalette`, persisted in `ArtifactStorageService`, and editable via `generateConceptVisualTool` in chat.

### P4 — Model Routing & Production Reliability
12. **Wire `role` in `getLLMProvider({ role })`** across all agents with automatic OpenRouter → Gemini fallback on 429/5xx, populate `electricalSpec`/`riggingSpec` in `budget_agent.ts`, and add streaming + full Firestore sync to `/approve` and `/technical-reviews/sign-off`.
