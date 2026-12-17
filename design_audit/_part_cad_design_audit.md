# Event Design, CAD, Blueprint Extraction, Visual Generation & Artifact Pipeline Audit

**Auditor:** `cad-design-auditor`  
**Scope:** Visual generation, CV blueprint extraction, 2D/3D spatial CAD & Draw.io serialization, production PDFs, stage cues, artifact API/storage, and Flutter rendering/workspace integration.  
**Constraint:** Read-only code audit (no source files modified).

---

## Executive Summary

While Eventology has strong standalone deterministic modules (`SpatialLayoutGenerator`, `SpatialSvgSerializer`, `DrawIoXmlSerializer`, `SpatialConstraintSolver`, `Spatial3DGenerator`, `StageCueEngine`), the **end-to-end event design pipeline is heavily fragmented and relies on hardcoded stubs or disconnected layers** at critical handoffs:

1. **Critical Bugs / Broken Integrations:**
   - **3D DXF Export Corrupts Line Coordinates:** `SpatialDxfSerializer.serialize3D` (`spatial_dxf_serializer.ts:280-289`) writes DXF group codes `20` and `30` (start Y/Z) instead of `21` and `31` (end Y/Z) for every `LINE` entity.
   - **3D Scene Always Falls Back to 25m × 40m × 6m:** `engineering_verification_agent.ts:1412-1414` reads `venueSpatial.roomWidthM` and `roomLengthM`, but `VenueSpatialEgressSpec` defines `lengthM` and `widthM`. Both are `undefined`, causing silent fallback to `25 × 40 × 6m`.
   - **CV Blueprint Extractor Drops Real Images > ~60KB & Hardcodes Doors:** `BlueprintVisionService.runPythonCvExtractor` (`blueprint_vision_service.ts:96-98`) only passes `--base64` when `inputBase64.length < 80000` and never uses `--read-stdin`. Larger images cause `cv_blueprint_extractor.py` to silently generate a synthetic test canvas (`decode_image_input:65-86`). Furthermore, `cv_blueprint_extractor.py:202-230` hardcodes 3 doors instead of detecting wall discontinuities, and `BlueprintVisionService.parseBlueprint:215-252` ignores `pyCv.doors` anyway.
   - **Production PDFs Are Hardcoded Templates:** `PdfGeneratorService` (`pdf_generator_service.ts:180-186, 237-264, 292-300`) prints hardcoded compliance matrices (`PASS: Certified Safe (1.71 m²/p)`), hardcoded BOM rows (`₹ 8,67,000`), and hardcoded CPM timelines regardless of actual workflow data or `requires_review` failures.
   - **Flutter Floorplan Viewer & Workspace Are Disconnected:** `ai_workspace_screen.dart:606-620` renders artifacts as plain `ListTile`s with no `onTap`, no concept visual image preview, no floorplan viewer, no 3D viewer, and no PDF/DXF/Draw.io actions. `event_detail_screen.dart:379-471` feeds `InteractiveTechnicalFloorplanViewer` a hardcoded `mockLayout` and its `DXF` / `Edit in Draw.io` buttons only show `SnackBar`s.

---

## 1. Visual Generation & Moodboard Pipeline

**Files:**
- `eventology_backend/src/tools/visual_generation.ts`
- `eventology_backend/src/services/visual/image_generation_service.ts`
- `eventology_backend/src/agents/event_planning_agent.ts`

### Findings
- **Opt-In Flag Gating:** In `event_planning_agent.ts:179`, concept visual generation only runs when `(state.metadata as any)?.includeConceptVisual === true`. Standard runs without this metadata flag emit zero concept renders.
- **Single Image Only (No Moodboards / Multi-Angle Renders):** `event_planning_agent.ts:183-204` generates at most 1 image (`mandap`, `stage`, or `venue_styling`). There is no multi-panel moodboard generation (e.g., entrance + table_decor + floral + lighting_mood + stage) and no color-palette extraction from user preferences (`colorPalette` is omitted in `event_planning_agent.ts:196-204`).
- **Tool Disconnection:** `generateConceptVisualTool` (`visual_generation.ts:9-54`) is defined as a LangChain tool, but `event_planning_agent.ts` calls `imageGenerationService.generate(...)` directly. No interactive design-refinement loop or chat-driven re-generation exists.
- **Provider & Storage Gaps:**
  - `ImageGenerationService.generateViaOpenRouter` (`image_generation_service.ts:84-138`) returns an external `imageUrl` (often ephemeral/expiring on third-party CDNs) without persisting it to `ArtifactStorageService`.
  - `generateViaImagen` (`image_generation_service.ts:143-194`) requires a static `GOOGLE_CLOUD_ACCESS_TOKEN` env var (which expires hourly) rather than using Google ADC/service account auth, and coerces `"4:3"` and `"9:16"` to `"16:9"` (line 167).
  - Offline fallback (`lines 223-234`) returns `success: false` with `modelUsed: "offline_placeholder"` and no fallback SVG/moodboard card.
- **No Frontend Rendering:** `ai_workspace_screen.dart` has no widget to render `concept_visual` artifacts (`contentUrl` or `imageBase64`).

---

## 2. Computer Vision Blueprint Extraction & Custom-Room Ingestion

**Files:**
- `eventology_backend/src/tools/cv_blueprint_extractor.py`
- `eventology_backend/src/services/spatial/blueprint_vision_service.ts`
- `eventology_backend/src/api/artifact_routes.ts` (`POST /api/artifacts/blueprint/parse`)

### Findings
- **Silent Fallback to Synthetic Test Canvas for Real Images (`> ~60KB`):**
  - `cv_blueprint_extractor.py:263-274` supports `--read-stdin`, but `BlueprintVisionService.runPythonCvExtractor` (`blueprint_vision_service.ts:96-104`) only passes `--base64` if `inputBase64.length < 80000` and never writes to `stdin`.
  - Any real floorplan image larger than ~60KB is omitted from `args`, causing `decode_image_input` (`cv_blueprint_extractor.py:65-86`) to silently draw a synthetic 1600×1000 test hall and return `success: true, vision_confidence: 0.96`.
- **Hardcoded Doorways (No Actual Wall-Break Detection):**
  - Despite the docstring claiming *"Wall Boundary Discontinuities -> Ingress / Egress Door Openings"*, `cv_blueprint_extractor.py:202-230` returns 3 hardcoded doors (`door-n1`, `door-s1`, `door-w1`) scaled to `length_m` and `width_m`.
  - `BlueprintVisionService.parseBlueprint` (`blueprint_vision_service.ts:215-252`) also hardcodes its own 3 doors and ignores `pyCv.doors`.
- **Fabricated Structural Columns on Column-Free Halls:**
  - `cv_blueprint_extractor.py:183-199` and `blueprint_vision_service.ts:194-211` both fabricate a 3×2 grid of 6 columns whenever fewer than 4 columns are detected, misrepresenting column-free ballrooms.
- **Pixel Dimension & Scale Guessing:**
  - `blueprint_vision_service.ts:132-148` guesses `rawWidthPx`/`rawHeightPx` from byte length (`1200x800`, `1920x1080`, or `1600x1000`) instead of reading image headers.
  - Without `known_length_m`, `cv_blueprint_extractor.py:139` hardcodes `length_m` to `32.0` or `28.0`.
- **Hardcoded Windows Path:** `blueprint_vision_service.ts:80` hardcodes `"C:\\Users\\Admin\\AppData\\Local\\Python\\bin\\python.exe"` as the first Python binary candidate.
- **No Frontend Upload Flow:** No Flutter screen or widget calls `POST /api/artifacts/blueprint/parse`.

---

## 3. 2D Spatial CAD, Constraint Solver, Draw.io XML & 3D Elevation

**Files:**
- `eventology_backend/src/services/spatial/spatial_layout_generator.ts`
- `eventology_backend/src/services/spatial/spatial_layout_service.ts`
- `eventology_backend/src/services/spatial/spatial_constraint_solver.ts`
- `eventology_backend/src/services/spatial/spatial_dxf_serializer.ts`
- `eventology_backend/src/services/spatial/spatial_svg_serializer.ts`
- `eventology_backend/src/services/spatial/drawio_xml_serializer.ts`
- `eventology_backend/src/services/spatial/spatial_3d_generator.ts`
- `eventology_backend/src/agents/engineering_verification_agent.ts`

### Findings
- **DXF 3D Serialization Bug (`spatial_dxf_serializer.ts:280-289`):**
  - Inside `SpatialDxfSerializer.serialize3D`, `addLine` emits group codes `10, 20, 30` for the start point and `11, 20, 30` (instead of `11, 21, 31`) for the end point, corrupting all 3D hoist/rigging line entities.
  - Additionally, `serialize3D` only projects top-down 2D rectangles (`z = 0.0`) rather than 3D `3DFACE` / `POLYLINE` volumes with `heightZ`, and is never called outside unit tests.
- **3D Scene Field Mismatch & Silent Defaults (`engineering_verification_agent.ts:1410-1436`):**
  - Reads `(venueSpatial as any)?.roomWidthM ?? 25` and `roomLengthM ?? 40`, whereas `VenueSpatialEgressSpec` uses `lengthM` and `widthM`. As a result, `Spatial3DGenerator.generate` always receives `25m × 40m × 6m` instead of actual venue dimensions.
  - `Spatial3DGenerator.generate` (`spatial_3d_generator.ts:27-162`) does not validate zero/negative `roomWidthM`, `roomDepthM`, `roomHeightM`, or `stageRiserHeightM` (contradicting its docstring rule *"Zero Invented Dimensions — rejects missing room height or stage riser height"*).
- **Spatial Constraint Solver Is Unwired (`spatial_constraint_solver.ts`):**
  - `SpatialConstraintSolver` implements AABB collision detection, column clearance buffers, and 3D sightline occlusion raycasting, but is **never called** by `SpatialLayoutGenerator`, `SpatialLayoutService`, `BlueprintVisionService`, or `engineering_verification_agent.ts`.
  - Furthermore, `SpatialLayoutModel` (`spatial_layout_types.ts`) has no `columns` field for `SpatialLayoutGenerator` to even pass to the solver (only `BlueprintVisionParseResult` exposes `columns` in `detectedFeatures`).
- **2D Layout Customization Gaps (`spatial_layout_generator.ts` & `engineering_verification_agent.ts`):**
  - `engineering_verification_agent.ts:1174-1186` does not pass `seatingSpec`, `stageSpec`, or `equipmentSpecs` to `SpatialLayoutService`, so generated floorplans always default to `theatre_chairs_only` rectangular row blocks (`spatial_layout_generator.ts:328-354`), even for weddings/banquets.
  - Non-rectangular rooms (L-shaped, octagonal, curved halls, or outdoor lawns with tents/mandaps) are unsupported—`RoomBoundary2D` is strictly a single axis-aligned rectangle (`lengthM × widthM`).
  - `SpatialLayoutGenerator` does not invoke `DrawIoXmlSerializer` (only `BlueprintVisionService` and `POST /api/artifacts/drawio/serialize` do), so workflow-generated `spatial_layout` artifacts lack Draw.io XML/embed URLs.
  - All CAD/3D outputs in `engineering_verification_agent.ts` are gated behind `state.metadata.includeSpatialCadLayout`, `exportDxf`, and `include3dScene` flags.

---

## 4. Production PDFs, Stage Cues & Artifact Storage/Routes

**Files:**
- `eventology_backend/src/services/pdf/pdf_generator_service.ts`
- `eventology_backend/src/services/ops/stage_cue_engine.ts`
- `eventology_backend/src/services/storage/artifact_storage_service.ts`
- `eventology_backend/src/api/artifact_routes.ts`

### Findings
- **Hardcoded PDF Content (`pdf_generator_service.ts`):**
  - `renderTechnicalBriefContent` (`lines 180-186`) renders a **hardcoded** 5-row compliance matrix showing `PASS: Certified Safe (1.71 m²/p)`, `4 Exits × 2.0m`, `48 kW Total Connected Load`, and `PASS: Compliant (10m Buffer)` even when `artifact.status === "requires_review"` or the event has failed life-safety checks. It also truncates `artifact.content` to 750 chars (`line 208`).
  - `renderBOMContent` (`lines 237-264`) renders 8 **hardcoded** BOM items totaling `₹ 8,67,000 (INR)`, ignoring actual `budgetBreakdown` / `lineItems`.
  - `renderScheduleContent` (`lines 292-300`) renders a **hardcoded** `cpmSample` array, ignoring actual CPM schedules.
  - `PdfGeneratorService` has no support for embedding 2D floorplan SVGs, 3D elevation diagrams, or concept visual images into the PDF.
- **Stage Cue Engine Is Unwired (`stage_cue_engine.ts`):**
  - `StageCueEngine` (SMPTE timecode conversion, live cue state machine, curfew compression) is never imported or called by any agent, graph node, or API route—only by `stage_cue_engine.test.ts`.
- **Artifact Storage & Route Limitations (`artifact_storage_service.ts` & `artifact_routes.ts`):**
  - `ArtifactStorageService.uploadArtifact` (`lines 89, 95`) hardcodes `.pdf` in both `localFilePath` and `cloudStoragePath` regardless of `mimeType` (e.g., `.dxf`, `.svg`, `.png`).
  - `getArtifactBuffer` (`lines 149-176`) only checks in-memory cache and local disk (`${cleanId}.pdf`); it does **not** fetch from Firebase Cloud Storage if a Cloud Run instance restarts or scales horizontally.
  - `POST /api/artifacts/:workflowId/generate-pdf` (`artifact_routes.ts:51-67`) silently fabricates a synthetic `"verified"` brief artifact if `targetArtifact` is not found in Firestore.

---

## 5. Flutter Floorplan Viewer & AI Workspace Rendering

**Files:**
- `eventology_app/lib/features/user/events/widgets/interactive_technical_floorplan_viewer.dart`
- `eventology_app/lib/models/spatial_floorplan_model.dart`
- `eventology_app/lib/features/user/events/screens/event_detail_screen.dart`
- `eventology_app/lib/features/user/ai/screens/ai_workspace_screen.dart`

### Findings
- **AI Workspace Does Not Render Visuals, Floorplans, or 3D Models (`ai_workspace_screen.dart:575-640`):**
  - `_buildEngineeringArtifactsCard` only displays up to 6 `ListTile`s showing `title`, `type`, and `status`, with **no `onTap` handler**.
  - `concept_visual` images, `spatial_layout` SVGs, `spatial-3d` JSON scenes, `cad_export` DXFs, Draw.io edit links, and PDF downloads are completely invisible/inaccessible in the AI Workspace.
- **Event Detail CAD Tab Uses Hardcoded Mock Data & Fake Buttons (`event_detail_screen.dart:378-474`):**
  - `_buildFloorplanCadTab` passes a hardcoded `const mockLayout` (`32.0m × 20.0m`) to `InteractiveTechnicalFloorplanViewer`.
  - The `DXF` and `Edit in Draw.io` buttons (`lines 439-465`) only trigger `ScaffoldMessenger` `SnackBar`s without calling `/api/artifacts/drawio/serialize` or downloading any file.
- **Client Model Discards Backend Geometry (`spatial_floorplan_model.dart:212-290`):**
  - `TechnicalFloorplanModel.fromArtifact` ignores `artifact.content` (SVG/JSON) and only reads basic metadata (`roomLengthM`, `roomWidthM`, `doorsCount`), then synthesizes generic stage, ramp, wheelchair bay, and door coordinates on the client.
  - `InteractiveTechnicalFloorplanViewer` supports pan/zoom/layer-toggle/tap-to-inspect, but is **read-only** (no drag-and-drop furniture/stage editing, no custom room polygon drawing, no 3D elevation preview).

---

## 6. Top Recommendations (Prioritized)

1. **Fix Data Integrity Bugs Immediately:**
   - Fix DXF `21`/`31` group codes in `SpatialDxfSerializer.serialize3D`.
   - Fix `lengthM`/`widthM` field mapping in `engineering_verification_agent.ts:1412-1414` and add zero/missing dimension guards to `Spatial3DGenerator.generate`.
   - Pass `pyCv` images >80KB via `stdin` (`--read-stdin`) in `BlueprintVisionService`, remove synthetic test-canvas fallback for production calls, and wire `pyCv.doors` / real wall-opening detection.
   - Replace hardcoded tables in `PdfGeneratorService` with dynamic data from `artifact.content`/`metadata` and workflow state.
2. **Unify the Spatial & Visual Pipeline:**
   - Wire `SpatialConstraintSolver` into `SpatialLayoutGenerator` (and pass `columns` + `seatingSpec` for banquet/mandap/theatre modes).
   - Auto-enable `includeConceptVisual`, `includeSpatialCadLayout`, and `include3dScene` in default planning/engineering workflows (or expose clear toggles in the 5-step planner), and persist generated concept visuals to `ArtifactStorageService`.
   - Wire `StageCueEngine` into an operational/run-of-show API route and agent tool.
3. **Wire Flutter UI to Real Artifacts:**
   - Add an Artifact Preview / Visual Studio drawer or tabs in `ai_workspace_screen.dart` for `concept_visual` moodboards, `InteractiveTechnicalFloorplanViewer`, 3D elevation preview, Draw.io launch, DXF download, and PDF export.
   - Update `TechnicalFloorplanModel.fromArtifact` to parse actual backend `SpatialLayoutModel` JSON (instead of re-synthesizing fake geometry) and connect `event_detail_screen.dart` to real workflow artifacts.
